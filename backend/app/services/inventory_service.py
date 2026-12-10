"""StockSense Catalog & Inventory Management Service."""

from typing import List, Optional, Tuple
from uuid import UUID
from sqlalchemy import func, or_
from sqlalchemy.orm import Session
from app.core.exceptions import ConflictException, NotFoundException
from app.models.category import Category
from app.models.product import InventoryMovement, Product
from app.models.sale import SaleItem
from app.models.supplier import Supplier
from app.schemas.product import (
    CategoryCreate,
    CategoryOut,
    CategoryUpdate,
    InventoryValuationOut,
    ProductCreate,
    ProductOut,
    ProductUpdate,
    SupplierCreate,
    SupplierOut,
    SupplierUpdate
)
from app.services.alert_service import AlertService
from app.services.audit_service import AuditService


class InventoryService:
    # =========================================================================
    # CATEGORIES
    # =========================================================================
    @staticmethod
    def list_categories(db: Session, tenant_id: UUID) -> List[CategoryOut]:
        results = (
            db.query(Category, func.count(Product.id).label("product_count"))
            .outerjoin(Product, (Product.category_id == Category.id) & (Product.tenant_id == tenant_id) & (Product.is_active.is_(True)))
            .filter(Category.tenant_id == tenant_id)
            .group_by(Category.id)
            .order_by(Category.name.asc())
            .all()
        )
        return [
            CategoryOut(
                id=c.id,
                name=c.name,
                created_at=c.created_at,
                product_count=count
            )
            for c, count in results
        ]

    @staticmethod
    def create_category(db: Session, tenant_id: UUID, user_id: UUID, data: CategoryCreate) -> Category:
        existing = (
            db.query(Category)
            .filter(Category.tenant_id == tenant_id, func.lower(Category.name) == data.name.strip().lower())
            .first()
        )
        if existing:
            raise ConflictException(f"Category '{data.name}' already exists in this tenant")

        category = Category(
            tenant_id=tenant_id,
            name=data.name.strip()
        )
        db.add(category)
        db.flush()

        AuditService.log_event(
            db=db,
            tenant_id=tenant_id,
            user_id=user_id,
            action="CREATE_CATEGORY",
            entity_type="category",
            entity_id=category.id,
            changes={"name": category.name}
        )
        db.commit()
        db.refresh(category)
        return category

    @staticmethod
    def update_category(db: Session, tenant_id: UUID, user_id: UUID, category_id: UUID, data: CategoryUpdate) -> Category:
        category = db.query(Category).filter(Category.tenant_id == tenant_id, Category.id == category_id).first()
        if not category:
            raise NotFoundException("Category not found")

        existing = (
            db.query(Category)
            .filter(
                Category.tenant_id == tenant_id,
                Category.id != category_id,
                func.lower(Category.name) == data.name.strip().lower()
            )
            .first()
        )
        if existing:
            raise ConflictException(f"Another category named '{data.name}' already exists")

        old_name = category.name
        category.name = data.name.strip()

        AuditService.log_event(
            db=db,
            tenant_id=tenant_id,
            user_id=user_id,
            action="UPDATE_CATEGORY",
            entity_type="category",
            entity_id=category.id,
            changes={"old_name": old_name, "new_name": category.name}
        )
        db.commit()
        db.refresh(category)
        return category

    @staticmethod
    def delete_category(db: Session, tenant_id: UUID, user_id: UUID, category_id: UUID) -> None:
        category = db.query(Category).filter(Category.tenant_id == tenant_id, Category.id == category_id).first()
        if not category:
            raise NotFoundException("Category not found")

        # Block delete if products are linked per Section 7.2
        linked_products_count = db.query(Product).filter(Product.tenant_id == tenant_id, Product.category_id == category_id).count()
        if linked_products_count > 0:
            raise ConflictException(
                f"Cannot delete category '{category.name}' because {linked_products_count} product(s) are assigned to it. "
                "Please reassign those products to another category first."
            )

        db.delete(category)
        AuditService.log_event(
            db=db,
            tenant_id=tenant_id,
            user_id=user_id,
            action="DELETE_CATEGORY",
            entity_type="category",
            entity_id=category_id,
            changes={"deleted_category": category.name}
        )
        db.commit()

    # =========================================================================
    # SUPPLIERS
    # =========================================================================
    @staticmethod
    def list_suppliers(db: Session, tenant_id: UUID) -> List[SupplierOut]:
        results = (
            db.query(Supplier, func.count(Product.id).label("product_count"))
            .outerjoin(Product, (Product.supplier_id == Supplier.id) & (Product.tenant_id == tenant_id) & (Product.is_active.is_(True)))
            .filter(Supplier.tenant_id == tenant_id)
            .group_by(Supplier.id)
            .order_by(Supplier.name.asc())
            .all()
        )
        return [
            SupplierOut(
                id=s.id,
                name=s.name,
                contact_name=s.contact_name,
                email=s.email,
                phone=s.phone,
                address=s.address,
                is_active=s.is_active,
                created_at=s.created_at,
                product_count=count
            )
            for s, count in results
        ]

    @staticmethod
    def create_supplier(db: Session, tenant_id: UUID, user_id: UUID, data: SupplierCreate) -> Supplier:
        existing = (
            db.query(Supplier)
            .filter(Supplier.tenant_id == tenant_id, func.lower(Supplier.name) == data.name.strip().lower())
            .first()
        )
        if existing:
            raise ConflictException(f"Supplier '{data.name}' already exists in this tenant")

        supplier = Supplier(
            tenant_id=tenant_id,
            name=data.name.strip(),
            contact_name=data.contact_name,
            email=data.email,
            phone=data.phone,
            address=data.address,
            is_active=True
        )
        db.add(supplier)
        db.flush()

        AuditService.log_event(
            db=db,
            tenant_id=tenant_id,
            user_id=user_id,
            action="CREATE_SUPPLIER",
            entity_type="supplier",
            entity_id=supplier.id,
            changes={"name": supplier.name}
        )
        db.commit()
        db.refresh(supplier)
        return supplier

    @staticmethod
    def update_supplier(db: Session, tenant_id: UUID, user_id: UUID, supplier_id: UUID, data: SupplierUpdate) -> Supplier:
        supplier = db.query(Supplier).filter(Supplier.tenant_id == tenant_id, Supplier.id == supplier_id).first()
        if not supplier:
            raise NotFoundException("Supplier not found")

        if data.name:
            existing = (
                db.query(Supplier)
                .filter(
                    Supplier.tenant_id == tenant_id,
                    Supplier.id != supplier_id,
                    func.lower(Supplier.name) == data.name.strip().lower()
                )
                .first()
            )
            if existing:
                raise ConflictException(f"Another supplier named '{data.name}' already exists")
            supplier.name = data.name.strip()

        if data.contact_name is not None:
            supplier.contact_name = data.contact_name
        if data.email is not None:
            supplier.email = data.email
        if data.phone is not None:
            supplier.phone = data.phone
        if data.address is not None:
            supplier.address = data.address
        if data.is_active is not None:
            supplier.is_active = data.is_active

        AuditService.log_event(
            db=db,
            tenant_id=tenant_id,
            user_id=user_id,
            action="UPDATE_SUPPLIER",
            entity_type="supplier",
            entity_id=supplier.id,
            changes=data.model_dump(exclude_unset=True)
        )
        db.commit()
        db.refresh(supplier)
        return supplier

    @staticmethod
    def delete_supplier(db: Session, tenant_id: UUID, user_id: UUID, supplier_id: UUID) -> None:
        supplier = db.query(Supplier).filter(Supplier.tenant_id == tenant_id, Supplier.id == supplier_id).first()
        if not supplier:
            raise NotFoundException("Supplier not found")

        linked_count = db.query(Product).filter(Product.tenant_id == tenant_id, Product.supplier_id == supplier_id).count()
        if linked_count > 0:
            raise ConflictException(
                f"Cannot delete supplier '{supplier.name}' because {linked_count} product(s) are linked to it. "
                "You can deactivate this supplier instead."
            )

        db.delete(supplier)
        AuditService.log_event(
            db=db,
            tenant_id=tenant_id,
            user_id=user_id,
            action="DELETE_SUPPLIER",
            entity_type="supplier",
            entity_id=supplier_id,
            changes={"deleted_supplier": supplier.name}
        )
        db.commit()

    # =========================================================================
    # PRODUCTS
    # =========================================================================
    @staticmethod
    def create_product(db: Session, tenant_id: UUID, user_id: UUID, data: ProductCreate) -> Product:
        # Check SKU uniqueness
        sku_clean = data.sku.strip()
        existing_sku = db.query(Product).filter(Product.tenant_id == tenant_id, Product.sku == sku_clean).first()
        if existing_sku:
            raise ConflictException(f"SKU '{sku_clean}' already exists in your catalog")

        # Check Barcode uniqueness if provided
        barcode_clean = data.barcode.strip() if data.barcode else None
        if barcode_clean:
            existing_barcode = (
                db.query(Product)
                .filter(Product.tenant_id == tenant_id, Product.barcode == barcode_clean)
                .first()
            )
            if existing_barcode:
                raise ConflictException(f"Barcode '{barcode_clean}' is already assigned to '{existing_barcode.name}'")

        # Validate category belongs to this tenant
        category = db.query(Category).filter(Category.tenant_id == tenant_id, Category.id == data.category_id).first()
        if not category:
            raise NotFoundException("Specified Category does not belong to your business")

        # Validate supplier if provided
        if data.supplier_id:
            supplier = db.query(Supplier).filter(Supplier.tenant_id == tenant_id, Supplier.id == data.supplier_id).first()
            if not supplier:
                raise NotFoundException("Specified Supplier does not belong to your business")

        product = Product(
            tenant_id=tenant_id,
            sku=sku_clean,
            barcode=barcode_clean,
            name=data.name.strip(),
            description=data.description,
            category_id=data.category_id,
            supplier_id=data.supplier_id,
            unit_price=data.unit_price,
            cost_price=data.cost_price,
            stock_quantity=data.stock_quantity,
            reorder_threshold=data.reorder_threshold,
            is_active=True
        )
        db.add(product)
        db.flush()

        # Log initial stock movement if quantity > 0
        if data.stock_quantity > 0:
            movement = InventoryMovement(
                tenant_id=tenant_id,
                product_id=product.id,
                movement_type="INITIAL",
                quantity_delta=data.stock_quantity,
                quantity_after=data.stock_quantity,
                reason="Initial product creation stock balance",
                created_by=user_id
            )
            db.add(movement)

        # Evaluate stock alerts
        AlertService.evaluate_stock_level(
            db=db,
            tenant_id=tenant_id,
            product_id=product.id,
            current_stock=product.stock_quantity,
            reorder_threshold=product.reorder_threshold
        )

        AuditService.log_event(
            db=db,
            tenant_id=tenant_id,
            user_id=user_id,
            action="CREATE_PRODUCT",
            entity_type="product",
            entity_id=product.id,
            changes={"sku": product.sku, "name": product.name, "stock": product.stock_quantity}
        )
        db.commit()
        db.refresh(product)
        return product

    @staticmethod
    def get_product(db: Session, tenant_id: UUID, product_id: UUID) -> Product:
        product = db.query(Product).filter(Product.tenant_id == tenant_id, Product.id == product_id).first()
        if not product:
            raise NotFoundException("Product not found")
        return product

    @staticmethod
    def get_product_by_barcode(db: Session, tenant_id: UUID, barcode: str) -> Product:
        product = (
            db.query(Product)
            .filter(
                Product.tenant_id == tenant_id,
                Product.barcode == barcode.strip(),
                Product.is_active.is_(True)
            )
            .first()
        )
        if not product:
            raise NotFoundException(f"No active product found with barcode '{barcode}'")
        return product

    @staticmethod
    def list_products(
        db: Session,
        tenant_id: UUID,
        query_str: Optional[str] = None,
        category_id: Optional[UUID] = None,
        supplier_id: Optional[UUID] = None,
        stock_status: Optional[str] = None,  # 'in_stock' | 'low_stock' | 'out_of_stock'
        is_active: Optional[bool] = True,
        page: int = 1,
        page_size: int = 50
    ) -> Tuple[List[Product], int]:
        query = db.query(Product).filter(Product.tenant_id == tenant_id)

        if is_active is not None:
            query = query.filter(Product.is_active == is_active)

        if category_id:
            query = query.filter(Product.category_id == category_id)

        if supplier_id:
            query = query.filter(Product.supplier_id == supplier_id)

        # Search parameter ?q= per sequence diagram D12
        if query_str and query_str.strip():
            clean_q = f"%{query_str.strip()}%"
            query = query.filter(
                or_(
                    Product.name.ilike(clean_q),
                    Product.sku.ilike(clean_q),
                    Product.barcode.ilike(clean_q)
                )
            )

        if stock_status == "out_of_stock":
            query = query.filter(Product.stock_quantity == 0)
        elif stock_status == "low_stock":
            query = query.filter(
                Product.stock_quantity > 0,
                Product.stock_quantity <= Product.reorder_threshold
            )
        elif stock_status == "in_stock":
            query = query.filter(Product.stock_quantity > Product.reorder_threshold)

        total = query.count()
        products = (
            query.order_by(Product.name.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
            .all()
        )
        return products, total

    @staticmethod
    def update_product(db: Session, tenant_id: UUID, user_id: UUID, product_id: UUID, data: ProductUpdate) -> Product:
        product = db.query(Product).filter(Product.tenant_id == tenant_id, Product.id == product_id).first()
        if not product:
            raise NotFoundException("Product not found")

        changes = {}
        if data.sku:
            sku_clean = data.sku.strip()
            existing_sku = (
                db.query(Product)
                .filter(Product.tenant_id == tenant_id, Product.id != product_id, Product.sku == sku_clean)
                .first()
            )
            if existing_sku:
                raise ConflictException(f"SKU '{sku_clean}' is already taken by another product")
            changes["sku"] = (product.sku, sku_clean)
            product.sku = sku_clean

        if data.barcode is not None:
            barcode_clean = data.barcode.strip() if data.barcode else None
            if barcode_clean:
                existing_barcode = (
                    db.query(Product)
                    .filter(Product.tenant_id == tenant_id, Product.id != product_id, Product.barcode == barcode_clean)
                    .first()
                )
                if existing_barcode:
                    raise ConflictException(f"Barcode '{barcode_clean}' is already assigned to '{existing_barcode.name}'")
            changes["barcode"] = (product.barcode, barcode_clean)
            product.barcode = barcode_clean

        if data.name:
            product.name = data.name.strip()
        if data.description is not None:
            product.description = data.description
        if data.category_id:
            category = db.query(Category).filter(Category.tenant_id == tenant_id, Category.id == data.category_id).first()
            if not category:
                raise NotFoundException("Specified Category not found in your business")
            product.category_id = data.category_id
        if data.supplier_id is not None:
            if data.supplier_id:
                supplier = db.query(Supplier).filter(Supplier.tenant_id == tenant_id, Supplier.id == data.supplier_id).first()
                if not supplier:
                    raise NotFoundException("Specified Supplier not found in your business")
            product.supplier_id = data.supplier_id
        if data.unit_price is not None:
            product.unit_price = data.unit_price
        if data.cost_price is not None:
            product.cost_price = data.cost_price
        if data.reorder_threshold is not None:
            product.reorder_threshold = data.reorder_threshold
            # Re-evaluate stock alerts under new threshold
            AlertService.evaluate_stock_level(
                db=db,
                tenant_id=tenant_id,
                product_id=product.id,
                current_stock=product.stock_quantity,
                reorder_threshold=product.reorder_threshold
            )

        AuditService.log_event(
            db=db,
            tenant_id=tenant_id,
            user_id=user_id,
            action="UPDATE_PRODUCT",
            entity_type="product",
            entity_id=product.id,
            changes=changes
        )
        db.commit()
        db.refresh(product)
        return product

    @staticmethod
    def delete_or_archive_product(db: Session, tenant_id: UUID, user_id: UUID, product_id: UUID) -> str:
        """Enforces Decision D3:

        If product has any linked sale items, hard delete is blocked to protect financial history;
        instead it is archived (is_active = False). If zero sales exist, hard delete is allowed.
        """
        product = db.query(Product).filter(Product.tenant_id == tenant_id, Product.id == product_id).first()
        if not product:
            raise NotFoundException("Product not found")

        has_sales = db.query(SaleItem).filter(SaleItem.tenant_id == tenant_id, SaleItem.product_id == product_id).first()
        if has_sales:
            # Cannot hard delete without breaking financial records; archive it
            product.is_active = False
            AuditService.log_event(
                db=db,
                tenant_id=tenant_id,
                user_id=user_id,
                action="ARCHIVE_PRODUCT",
                entity_type="product",
                entity_id=product.id,
                changes={"reason": "Archived due to existing sales history"}
            )
            db.commit()
            return "archived"
        else:
            db.delete(product)
            AuditService.log_event(
                db=db,
                tenant_id=tenant_id,
                user_id=user_id,
                action="DELETE_PRODUCT",
                entity_type="product",
                entity_id=product_id,
                changes={"name": product.name, "sku": product.sku}
            )
            db.commit()
            return "deleted"

    @staticmethod
    def archive_product(db: Session, tenant_id: UUID, user_id: UUID, product_id: UUID) -> Product:
        product = db.query(Product).filter(Product.tenant_id == tenant_id, Product.id == product_id).first()
        if not product:
            raise NotFoundException("Product not found")
        product.is_active = False
        AuditService.log_event(
            db=db,
            tenant_id=tenant_id,
            user_id=user_id,
            action="ARCHIVE_PRODUCT",
            entity_type="product",
            entity_id=product.id
        )
        db.commit()
        db.refresh(product)
        return product

    @staticmethod
    def restore_product(db: Session, tenant_id: UUID, user_id: UUID, product_id: UUID) -> Product:
        product = db.query(Product).filter(Product.tenant_id == tenant_id, Product.id == product_id).first()
        if not product:
            raise NotFoundException("Product not found")
        product.is_active = True
        AuditService.log_event(
            db=db,
            tenant_id=tenant_id,
            user_id=user_id,
            action="RESTORE_PRODUCT",
            entity_type="product",
            entity_id=product.id
        )
        db.commit()
        db.refresh(product)
        return product

    @staticmethod
    def adjust_stock(
        db: Session,
        tenant_id: UUID,
        user_id: UUID,
        product_id: UUID,
        quantity_delta: int,
        reason: str
    ) -> Product:
        """Atomic stock adjustment with inventory movement ledger and alert triggers."""
        product = (
            db.query(Product)
            .filter(Product.tenant_id == tenant_id, Product.id == product_id)
            .with_for_update()
            .first()
        )
        if not product:
            raise NotFoundException("Product not found")

        new_quantity = product.stock_quantity + quantity_delta
        if new_quantity < 0:
            raise ConflictException(
                f"Cannot decrement stock by {abs(quantity_delta)}. Current stock is {product.stock_quantity}; "
                "inventory cannot drop below zero."
            )

        product.stock_quantity = new_quantity

        movement = InventoryMovement(
            tenant_id=tenant_id,
            product_id=product.id,
            movement_type="ADJUSTMENT",
            quantity_delta=quantity_delta,
            quantity_after=new_quantity,
            reason=reason.strip(),
            created_by=user_id
        )
        db.add(movement)

        # Trigger or resolve alerts
        AlertService.evaluate_stock_level(
            db=db,
            tenant_id=tenant_id,
            product_id=product.id,
            current_stock=new_quantity,
            reorder_threshold=product.reorder_threshold
        )

        AuditService.log_event(
            db=db,
            tenant_id=tenant_id,
            user_id=user_id,
            action="ADJUST_STOCK",
            entity_type="product",
            entity_id=product.id,
            changes={"delta": quantity_delta, "new_stock": new_quantity, "reason": reason}
        )
        db.commit()
        db.refresh(product)
        return product

    @staticmethod
    def get_inventory_valuation(db: Session, tenant_id: UUID) -> InventoryValuationOut:
        products = db.query(Product).filter(Product.tenant_id == tenant_id, Product.is_active.is_(True)).all()
        total_products = len(products)
        total_units = sum(p.stock_quantity for p in products)

        products_with_cost = [p for p in products if p.cost_price is not None]
        products_lacking_cost = total_products - len(products_with_cost)

        val_at_retail = sum(float(p.unit_price) * p.stock_quantity for p in products)
        val_at_cost = sum(float(p.cost_price) * p.stock_quantity for p in products_with_cost) if products_with_cost else None

        return InventoryValuationOut(
            total_products_count=total_products,
            total_units_on_hand=total_units,
            valuation_at_cost=val_at_cost,
            valuation_at_retail=round(val_at_retail, 2),
            products_with_cost_data=len(products_with_cost),
            products_lacking_cost_data=products_lacking_cost
        )
