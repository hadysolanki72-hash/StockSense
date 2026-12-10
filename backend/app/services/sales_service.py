"""StockSense Atomic Sales, Billing & Invoicing Service.

Implements high-concurrency atomic checkout, gapless per-tenant invoice generation,
immutable sale snapshots, and GAAP/IFRS compliant refund compensations.
"""

from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, List, Optional, Tuple
from uuid import UUID
from sqlalchemy import func, text
from sqlalchemy.orm import Session
from app.core.exceptions import ConflictException, NotFoundException
from app.models.product import InventoryMovement, Product
from app.models.sale import SaleItem, SaleTransaction
from app.models.tenant import InvoiceCounter, Tenant, TenantSettings
from app.models.user import User
from app.schemas.sale import (
    InvoiceLineOut,
    InvoiceOut,
    RefundRequest,
    SaleCreateRequest,
    SaleItemOut,
    SaleTransactionOut
)
from app.services.alert_service import AlertService
from app.services.audit_service import AuditService


def round_money(val: float) -> Decimal:
    """Documented half-up rounding to 2 decimal places."""
    return Decimal(str(val)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


class SalesService:
    @staticmethod
    def process_sale(
        db: Session,
        tenant_id: UUID,
        cashier_id: UUID,
        idempotency_key: str,
        data: SaleCreateRequest
    ) -> SaleTransaction:
        """Atomic sale processing in ONE database transaction.

        Guarantees:
        - Concurrency protection: zero negative stock, no phantom deductions
        - Deadlock-free product locking order
        - Gapless sequential invoice numbers under row locks
        - Idempotency deduplication
        """
        # Step 1: Resolve idempotency key
        existing_sale = (
            db.query(SaleTransaction)
            .filter(
                SaleTransaction.tenant_id == tenant_id,
                SaleTransaction.idempotency_key == idempotency_key
            )
            .first()
        )
        if existing_sale:
            return existing_sale

        # Load tenant settings for currency, tax snapshot, and invoice prefix
        settings = db.query(TenantSettings).filter(TenantSettings.tenant_id == tenant_id).first()
        if not settings:
            raise NotFoundException("Tenant business settings not configured")

        # Step 2: Load and sort requested products by ID to establish deterministic lock order
        requested_product_ids = [item.product_id for item in data.items]
        cart_map: Dict[UUID, Tuple[int, float]] = {
            item.product_id: (item.quantity, item.line_discount) for item in data.items
        }

        # Sort product IDs to prevent database deadlocks on concurrent transactions
        sorted_product_ids = sorted(requested_product_ids)

        products = (
            db.query(Product)
            .filter(
                Product.tenant_id == tenant_id,
                Product.id.in_(sorted_product_ids),
                Product.is_active.is_(True)
            )
            .all()
        )

        if len(products) != len(set(requested_product_ids)):
            raise ConflictException("One or more requested items are inactive, archived, or do not exist")

        product_by_id = {p.id: p for p in products}

        # Step 3: Atomic conditional stock deduction for each product
        deducted_products: List[Tuple[Product, int, int]] = []  # (product, quantity, new_stock)
        for pid in sorted_product_ids:
            qty, _ = cart_map[pid]
            prod = product_by_id[pid]

            # Atomic conditional update query
            bind = db.get_bind()
            if bind.dialect.name == "sqlite":
                prod_row = (
                    db.query(Product)
                    .filter(
                        Product.id == pid,
                        Product.tenant_id == tenant_id,
                        Product.is_active == True,
                        Product.stock_quantity >= qty
                    )
                    .with_for_update()
                    .first()
                )
                if prod_row:
                    prod_row.stock_quantity -= qty
                    prod_row.updated_at = datetime.now(timezone.utc)
                    db.flush()
                    result = (prod_row.stock_quantity,)
                else:
                    result = None
            else:
                stmt = text("""
                    UPDATE products
                    SET stock_quantity = stock_quantity - :qty,
                        updated_at = :updated_at
                    WHERE id = :product_id
                      AND tenant_id = :tenant_id
                      AND is_active = true
                      AND stock_quantity >= :qty
                    RETURNING stock_quantity
                """)
                result = db.execute(
                    stmt,
                    {
                        "qty": qty,
                        "updated_at": datetime.now(timezone.utc),
                        "product_id": pid,
                        "tenant_id": tenant_id
                    }
                ).fetchone()

            if result is None:
                # Capture metadata before rollback
                p_name = prod.name
                p_sku = prod.sku
                db.rollback()
                curr_stock = db.query(Product.stock_quantity).filter(Product.id == pid).scalar() or 0
                raise ConflictException(
                    f"Insufficient stock for product '{p_name}' (SKU: {p_sku}). "
                    f"Requested: {qty}, Available: {curr_stock}"
                )

            new_stock = result[0]
            deducted_products.append((prod, qty, new_stock))

        # Step 4: Compute financial totals from DB prices (never trusting client-supplied prices)
        line_items_data = []
        raw_subtotal = Decimal("0.00")
        raw_discount = Decimal("0.00")

        for prod, qty, _ in deducted_products:
            _, item_discount = cart_map[prod.id]
            unit_price = round_money(float(prod.unit_price))
            unit_cost = round_money(float(prod.cost_price)) if prod.cost_price is not None else None
            disc = round_money(item_discount)

            gross_line = unit_price * qty
            if disc > gross_line:
                disc = gross_line  # Cap discount at line gross

            line_tot = gross_line - disc
            raw_subtotal += gross_line
            raw_discount += disc

            line_items_data.append({
                "product": prod,
                "quantity": qty,
                "unit_price": unit_price,
                "unit_cost": unit_cost,
                "line_discount": disc,
                "line_total": line_tot
            })

        # Apply whole-bill discount if any
        whole_bill_disc = round_money(data.whole_bill_discount)
        total_discount = raw_discount + whole_bill_disc
        net_after_discount = max(Decimal("0.00"), raw_subtotal - total_discount)

        # Tax calculation according to tenant snapshot
        tax_rate_dec = Decimal(str(settings.tax_rate))
        tax_inclusive = settings.tax_inclusive

        if tax_rate_dec > 0:
            if tax_inclusive:
                # Tax is included in the price: base = net / (1 + rate/100)
                base_amount = net_after_discount / (Decimal("1.00") + (tax_rate_dec / Decimal("100.00")))
                tax_amount = round_money(float(net_after_discount - base_amount))
                grand_total = net_after_discount
            else:
                # Tax is added on top of net amount
                tax_amount = round_money(float(net_after_discount * (tax_rate_dec / Decimal("100.00"))))
                grand_total = net_after_discount + tax_amount
        else:
            tax_amount = Decimal("0.00")
            grand_total = net_after_discount

        # Step 5: Acquire gapless invoice number under row-level lock on invoice_counters
        counter_row = (
            db.query(InvoiceCounter)
            .filter(InvoiceCounter.tenant_id == tenant_id)
            .with_for_update()
            .first()
        )
        if not counter_row:
            counter_row = InvoiceCounter(tenant_id=tenant_id, next_number=1)
            db.add(counter_row)
            db.flush()

        invoice_seq = counter_row.next_number
        counter_row.next_number += 1

        prefix = settings.invoice_prefix or "INV-"
        invoice_number = f"{prefix}{invoice_seq:06d}"

        # Step 6: Create sale transaction header
        sale = SaleTransaction(
            tenant_id=tenant_id,
            invoice_number=invoice_number,
            cashier_id=cashier_id,
            status="COMPLETED",
            kind="SALE",
            subtotal=float(raw_subtotal),
            discount_total=float(total_discount),
            tax_total=float(tax_amount),
            total_amount=float(grand_total),
            payment_method=data.payment_method.upper(),
            tax_rate_snapshot=float(settings.tax_rate),
            tax_inclusive_snapshot=tax_inclusive,
            idempotency_key=idempotency_key,
            customer_name=data.customer_name.strip() if data.customer_name else None
        )
        db.add(sale)
        db.flush()

        # Step 7: Insert line items and inventory movements
        for item in line_items_data:
            prod = item["product"]
            sale_item = SaleItem(
                tenant_id=tenant_id,
                transaction_id=sale.id,
                product_id=prod.id,
                product_name_snapshot=prod.name,
                sku_snapshot=prod.sku,
                quantity=item["quantity"],
                unit_price_at_sale=float(item["unit_price"]),
                unit_cost_at_sale=float(item["unit_cost"]) if item["unit_cost"] is not None else None,
                line_discount=float(item["line_discount"]),
                line_total=float(item["line_total"])
            )
            db.add(sale_item)

            movement = InventoryMovement(
                tenant_id=tenant_id,
                product_id=prod.id,
                movement_type="SALE",
                quantity_delta=-item["quantity"],
                quantity_after=prod.stock_quantity,
                reason=f"Sale #{invoice_number}",
                reference_type="sale_transaction",
                reference_id=sale.id,
                created_by=cashier_id
            )
            db.add(movement)

        # Step 8: Trigger stock alerts for products at or below threshold
        for prod, _, new_stk in deducted_products:
            AlertService.evaluate_stock_level(
                db=db,
                tenant_id=tenant_id,
                product_id=prod.id,
                current_stock=new_stk,
                reorder_threshold=prod.reorder_threshold
            )

        # Step 9: Audit log entry
        AuditService.log_event(
            db=db,
            tenant_id=tenant_id,
            user_id=cashier_id,
            action="CREATE_SALE",
            entity_type="sale_transaction",
            entity_id=sale.id,
            changes={"invoice": invoice_number, "total": float(grand_total), "items_count": len(line_items_data)}
        )

        db.commit()
        db.refresh(sale)
        return sale

    @staticmethod
    def process_refund(
        db: Session,
        tenant_id: UUID,
        owner_id: UUID,
        sale_id: UUID,
        data: RefundRequest
    ) -> SaleTransaction:
        """Process refund / credit note compensation (Section 7.4).

        Guarantees:
        - Original transaction is NEVER modified (satisfies DB immutability trigger)
        - Compensating REFUND transaction created and linked
        - Stock restored if restock=True
        - Audit trail recorded
        """
        original_sale = (
            db.query(SaleTransaction)
            .filter(SaleTransaction.tenant_id == tenant_id, SaleTransaction.id == sale_id)
            .first()
        )
        if not original_sale:
            raise NotFoundException("Original sale transaction not found")

        if original_sale.kind != "SALE":
            raise ConflictException("Cannot refund a transaction that is already a refund credit note")

        # Load existing refunds for this sale to ensure refund quantity doesn't exceed net sold
        prior_refunds = (
            db.query(SaleTransaction)
            .filter(
                SaleTransaction.tenant_id == tenant_id,
                SaleTransaction.original_transaction_id == sale_id,
                SaleTransaction.kind == "REFUND"
            )
            .all()
        )
        prior_refund_ids = [r.id for r in prior_refunds]
        prior_refunded_qty_by_prod: Dict[UUID, int] = {}
        if prior_refund_ids:
            refund_items = (
                db.query(SaleItem.product_id, func.sum(SaleItem.quantity))
                .filter(SaleItem.transaction_id.in_(prior_refund_ids))
                .group_by(SaleItem.product_id)
                .all()
            )
            prior_refunded_qty_by_prod = {p_id: int(qty) for p_id, qty in refund_items}

        original_items_map = {item.id: item for item in original_sale.items}

        settings = db.query(TenantSettings).filter(TenantSettings.tenant_id == tenant_id).first()
        prefix = settings.invoice_prefix or "INV-"

        # Acquire credit note number under lock
        counter_row = (
            db.query(InvoiceCounter)
            .filter(InvoiceCounter.tenant_id == tenant_id)
            .with_for_update()
            .first()
        )
        credit_note_seq = counter_row.next_number
        counter_row.next_number += 1
        credit_note_num = f"CN-{credit_note_seq:06d}"

        refund_subtotal = Decimal("0.00")
        refund_items_to_create = []

        for line in data.lines:
            orig_item = original_items_map.get(line.sale_item_id)
            if not orig_item:
                raise ConflictException(f"Line item {line.sale_item_id} does not belong to this sale")

            already_refunded = prior_refunded_qty_by_prod.get(orig_item.product_id, 0)
            max_refundable = orig_item.quantity - already_refunded
            if line.quantity > max_refundable:
                raise ConflictException(
                    f"Cannot refund {line.quantity} units of '{orig_item.product_name_snapshot}'. "
                    f"Original: {orig_item.quantity}, Already refunded: {already_refunded}, Remaining: {max_refundable}"
                )

            unit_price = Decimal(str(orig_item.unit_price_at_sale))
            unit_cost = Decimal(str(orig_item.unit_cost_at_sale)) if orig_item.unit_cost_at_sale is not None else None
            line_tot = unit_price * line.quantity
            refund_subtotal += line_tot

            refund_items_to_create.append({
                "product_id": orig_item.product_id,
                "name": orig_item.product_name_snapshot,
                "sku": orig_item.sku_snapshot,
                "quantity": line.quantity,
                "unit_price": unit_price,
                "unit_cost": unit_cost,
                "line_total": line_tot
            })

            # Restock inventory if requested
            if data.restock:
                prod = db.query(Product).filter(Product.id == orig_item.product_id).with_for_update().first()
                if prod:
                    prod.stock_quantity += line.quantity
                    movement = InventoryMovement(
                        tenant_id=tenant_id,
                        product_id=prod.id,
                        movement_type="REFUND",
                        quantity_delta=line.quantity,
                        quantity_after=prod.stock_quantity,
                        reason=f"Refund #{credit_note_num}: {data.reason}",
                        reference_type="sale_transaction",
                        reference_id=sale_id,
                        created_by=owner_id
                    )
                    db.add(movement)

                    # Re-evaluate alert (restock may resolve an open alert)
                    AlertService.evaluate_stock_level(
                        db=db,
                        tenant_id=tenant_id,
                        product_id=prod.id,
                        current_stock=prod.stock_quantity,
                        reorder_threshold=prod.reorder_threshold
                    )

        # Calculate proportional tax on refund
        tax_rate_dec = Decimal(str(original_sale.tax_rate_snapshot))
        if tax_rate_dec > 0:
            if original_sale.tax_inclusive_snapshot:
                base_amount = refund_subtotal / (Decimal("1.00") + (tax_rate_dec / Decimal("100.00")))
                refund_tax = round_money(float(refund_subtotal - base_amount))
                refund_grand_total = refund_subtotal
            else:
                refund_tax = round_money(float(refund_subtotal * (tax_rate_dec / Decimal("100.00"))))
                refund_grand_total = refund_subtotal + refund_tax
        else:
            refund_tax = Decimal("0.00")
            refund_grand_total = refund_subtotal

        # Insert compensating REFUND transaction
        refund_txn = SaleTransaction(
            tenant_id=tenant_id,
            invoice_number=credit_note_num,
            cashier_id=owner_id,
            status="COMPLETED",
            kind="REFUND",
            original_transaction_id=original_sale.id,
            subtotal=float(refund_subtotal),
            discount_total=0.00,
            tax_total=float(refund_tax),
            total_amount=float(refund_grand_total),
            payment_method=original_sale.payment_method,
            tax_rate_snapshot=original_sale.tax_rate_snapshot,
            tax_inclusive_snapshot=original_sale.tax_inclusive_snapshot,
            idempotency_key=f"refund_{credit_note_num}",
            customer_name=original_sale.customer_name
        )
        db.add(refund_txn)
        db.flush()

        for item in refund_items_to_create:
            refund_item = SaleItem(
                tenant_id=tenant_id,
                transaction_id=refund_txn.id,
                product_id=item["product_id"],
                product_name_snapshot=item["name"],
                sku_snapshot=item["sku"],
                quantity=item["quantity"],
                unit_price_at_sale=float(item["unit_price"]),
                unit_cost_at_sale=float(item["unit_cost"]) if item["unit_cost"] is not None else None,
                line_discount=0.00,
                line_total=float(item["line_total"])
            )
            db.add(refund_item)

        AuditService.log_event(
            db=db,
            tenant_id=tenant_id,
            user_id=owner_id,
            action="PROCESS_REFUND",
            entity_type="sale_transaction",
            entity_id=refund_txn.id,
            changes={
                "credit_note": credit_note_num,
                "original_invoice": original_sale.invoice_number,
                "amount": float(refund_grand_total),
                "reason": data.reason
            }
        )

        db.commit()
        db.refresh(refund_txn)
        return refund_txn

    @staticmethod
    def get_invoice_data(db: Session, tenant_id: UUID, sale_id: UUID) -> InvoiceOut:
        """Construct full invoice view data per Section 7.3."""
        sale = (
            db.query(SaleTransaction)
            .filter(SaleTransaction.tenant_id == tenant_id, SaleTransaction.id == sale_id)
            .first()
        )
        if not sale:
            raise NotFoundException("Sale transaction not found")

        tenant = db.query(Tenant).filter(Tenant.id == tenant_id).first()
        settings = db.query(TenantSettings).filter(TenantSettings.tenant_id == tenant_id).first()
        cashier = db.query(User).filter(User.id == sale.cashier_id).first()

        lines = [
            InvoiceLineOut(
                name=item.product_name_snapshot,
                sku=item.sku_snapshot,
                quantity=item.quantity,
                unit_price=float(item.unit_price_at_sale),
                discount=float(item.line_discount),
                line_total=float(item.line_total)
            )
            for item in sale.items
        ]

        return InvoiceOut(
            invoice_number=sale.invoice_number,
            date=sale.created_at,
            business_name=tenant.business_name if tenant else "StockSense Store",
            business_address=settings.address if settings else None,
            business_phone=settings.phone if settings else None,
            gstin_or_tax_id=settings.gstin_or_tax_id if settings else None,
            cashier_name=cashier.full_name if cashier else "Cashier",
            customer_name=sale.customer_name,
            items=lines,
            subtotal=sale.subtotal,
            discount_total=sale.discount_total,
            tax_label=settings.tax_label if settings else "Tax",
            tax_rate=sale.tax_rate_snapshot,
            tax_total=sale.tax_total,
            tax_inclusive=sale.tax_inclusive_snapshot,
            grand_total=sale.total_amount,
            currency=settings.currency if settings else "INR",
            payment_method=sale.payment_method
        )
