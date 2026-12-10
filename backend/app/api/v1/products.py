"""StockSense Product Catalog & Inventory Router."""

from typing import List, Optional, Union
from uuid import UUID
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from app.core.exceptions import NotFoundException
from app.core.tenant import TenantContext, get_tenant_context, get_tenant_session, require_role
from app.models.category import Category
from app.models.product import InventoryMovement, Product
from app.models.supplier import Supplier
from app.schemas.pagination import PaginatedResponse
from app.schemas.product import (
    InventoryMovementOut,
    InventoryValuationOut,
    ProductCashierOut,
    ProductCreate,
    ProductOut,
    ProductUpdate,
    StockAdjustmentRequest
)
from app.services.inventory_service import InventoryService

router = APIRouter(tags=["Inventory & Products"])


def _to_product_out(p: Product, categories_map: dict, suppliers_map: dict, is_owner: bool) -> Union[ProductOut, ProductCashierOut]:
    cat_name = categories_map.get(p.category_id, "General")
    sup_name = suppliers_map.get(p.supplier_id) if p.supplier_id else None

    if p.stock_quantity == 0:
        stk_status = "out_of_stock"
    elif p.stock_quantity <= p.reorder_threshold:
        stk_status = "low_stock"
    else:
        stk_status = "in_stock"

    if is_owner:
        return ProductOut(
            id=p.id,
            sku=p.sku,
            barcode=p.barcode,
            name=p.name,
            description=p.description,
            category_id=p.category_id,
            category_name=cat_name,
            supplier_id=p.supplier_id,
            supplier_name=sup_name,
            unit_price=float(p.unit_price),
            cost_price=float(p.cost_price) if p.cost_price is not None else None,
            stock_quantity=p.stock_quantity,
            reorder_threshold=p.reorder_threshold,
            is_active=p.is_active,
            stock_status=stk_status,
            created_at=p.created_at,
            updated_at=p.updated_at
        )
    else:
        # Cashier projection: cost_price strictly stripped per Decision D4
        return ProductCashierOut(
            id=p.id,
            sku=p.sku,
            barcode=p.barcode,
            name=p.name,
            description=p.description,
            category_id=p.category_id,
            category_name=cat_name,
            unit_price=float(p.unit_price),
            stock_quantity=p.stock_quantity,
            reorder_threshold=p.reorder_threshold,
            is_active=p.is_active,
            stock_status=stk_status
        )


@router.get("/products")
def list_products(
    q: Optional[str] = Query(None, description="Search across product name, SKU, or barcode"),
    category_id: Optional[UUID] = Query(None),
    supplier_id: Optional[UUID] = Query(None),
    stock_status: Optional[str] = Query(None, pattern="^(in_stock|low_stock|out_of_stock)$"),
    is_active: Optional[bool] = Query(True),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    ctx: TenantContext = Depends(get_tenant_context),
    db: Session = Depends(get_tenant_session)
):
    """List and search products. Mask cost data for CASHIER role per Decision D4."""
    products, total = InventoryService.list_products(
        db=db,
        tenant_id=ctx.tenant_id,
        query_str=q,
        category_id=category_id,
        supplier_id=supplier_id,
        stock_status=stock_status,
        is_active=is_active,
        page=page,
        page_size=page_size
    )

    categories_map = {c.id: c.name for c in db.query(Category).filter(Category.tenant_id == ctx.tenant_id).all()}
    suppliers_map = {s.id: s.name for s in db.query(Supplier).filter(Supplier.tenant_id == ctx.tenant_id).all()}
    is_owner = (ctx.role == "OWNER")

    items = [_to_product_out(p, categories_map, suppliers_map, is_owner) for p in products]
    return {
        "items": items,
        "total": total,
        "page": page,
        "page_size": page_size
    }


@router.get("/products/barcode/{code}")
def get_by_barcode(
    code: str,
    ctx: TenantContext = Depends(get_tenant_context),
    db: Session = Depends(get_tenant_session)
):
    """Rapid barcode lookup for keyboard-wedge scanners and camera inputs."""
    product = InventoryService.get_product_by_barcode(db, ctx.tenant_id, code)
    categories_map = {c.id: c.name for c in db.query(Category).filter(Category.tenant_id == ctx.tenant_id).all()}
    suppliers_map = {s.id: s.name for s in db.query(Supplier).filter(Supplier.tenant_id == ctx.tenant_id).all()}
    return _to_product_out(product, categories_map, suppliers_map, is_owner=(ctx.role == "OWNER"))


@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(
    data: ProductCreate,
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    product = InventoryService.create_product(db, ctx.tenant_id, ctx.user_id, data)
    categories_map = {c.id: c.name for c in db.query(Category).filter(Category.tenant_id == ctx.tenant_id).all()}
    suppliers_map = {s.id: s.name for s in db.query(Supplier).filter(Supplier.tenant_id == ctx.tenant_id).all()}
    return _to_product_out(product, categories_map, suppliers_map, is_owner=True)


@router.get("/products/{product_id}")
def get_product(
    product_id: UUID,
    ctx: TenantContext = Depends(get_tenant_context),
    db: Session = Depends(get_tenant_session)
):
    product = InventoryService.get_product(db, ctx.tenant_id, product_id)
    categories_map = {c.id: c.name for c in db.query(Category).filter(Category.tenant_id == ctx.tenant_id).all()}
    suppliers_map = {s.id: s.name for s in db.query(Supplier).filter(Supplier.tenant_id == ctx.tenant_id).all()}
    return _to_product_out(product, categories_map, suppliers_map, is_owner=(ctx.role == "OWNER"))


@router.patch("/products/{product_id}", response_model=ProductOut)
def update_product(
    product_id: UUID,
    data: ProductUpdate,
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    product = InventoryService.update_product(db, ctx.tenant_id, ctx.user_id, product_id, data)
    categories_map = {c.id: c.name for c in db.query(Category).filter(Category.tenant_id == ctx.tenant_id).all()}
    suppliers_map = {s.id: s.name for s in db.query(Supplier).filter(Supplier.tenant_id == ctx.tenant_id).all()}
    return _to_product_out(product, categories_map, suppliers_map, is_owner=True)


@router.delete("/products/{product_id}")
def delete_product(
    product_id: UUID,
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    """Enforce Decision D3: Hard delete if no sales history, archive if sales history exists."""
    result = InventoryService.delete_or_archive_product(db, ctx.tenant_id, ctx.user_id, product_id)
    if result == "archived":
        return {
            "status": "archived",
            "message": "Product has recorded financial sales history and cannot be deleted. It has been safely archived."
        }
    return {
        "status": "deleted",
        "message": "Product successfully deleted."
    }


@router.post("/products/{product_id}/archive", response_model=ProductOut)
def archive_product(
    product_id: UUID,
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    product = InventoryService.archive_product(db, ctx.tenant_id, ctx.user_id, product_id)
    categories_map = {c.id: c.name for c in db.query(Category).filter(Category.tenant_id == ctx.tenant_id).all()}
    suppliers_map = {s.id: s.name for s in db.query(Supplier).filter(Supplier.tenant_id == ctx.tenant_id).all()}
    return _to_product_out(product, categories_map, suppliers_map, is_owner=True)


@router.post("/products/{product_id}/restore", response_model=ProductOut)
def restore_product(
    product_id: UUID,
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    product = InventoryService.restore_product(db, ctx.tenant_id, ctx.user_id, product_id)
    categories_map = {c.id: c.name for c in db.query(Category).filter(Category.tenant_id == ctx.tenant_id).all()}
    suppliers_map = {s.id: s.name for s in db.query(Supplier).filter(Supplier.tenant_id == ctx.tenant_id).all()}
    return _to_product_out(product, categories_map, suppliers_map, is_owner=True)


@router.post("/products/{product_id}/stock-adjustments", response_model=ProductOut)
@router.post("/products/{product_id}/adjust-stock", response_model=ProductOut)
def adjust_stock(
    product_id: UUID,
    data: StockAdjustmentRequest,
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    product = InventoryService.adjust_stock(
        db=db,
        tenant_id=ctx.tenant_id,
        user_id=ctx.user_id,
        product_id=product_id,
        quantity_delta=data.quantity_delta,
        reason=data.reason
    )
    categories_map = {c.id: c.name for c in db.query(Category).filter(Category.tenant_id == ctx.tenant_id).all()}
    suppliers_map = {s.id: s.name for s in db.query(Supplier).filter(Supplier.tenant_id == ctx.tenant_id).all()}
    return _to_product_out(product, categories_map, suppliers_map, is_owner=True)


@router.get("/inventory/valuation", response_model=InventoryValuationOut)
def get_valuation(
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    return InventoryService.get_inventory_valuation(db, ctx.tenant_id)


@router.get("/inventory/movements", response_model=PaginatedResponse[InventoryMovementOut])
def get_inventory_movements(
    product_id: Optional[UUID] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=100),
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    query = (
        db.query(InventoryMovement, Product.name, Product.sku)
        .join(Product, InventoryMovement.product_id == Product.id)
        .filter(InventoryMovement.tenant_id == ctx.tenant_id)
    )
    if product_id:
        query = query.filter(InventoryMovement.product_id == product_id)

    total = query.count()
    results = (
        query.order_by(InventoryMovement.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    items = [
        InventoryMovementOut(
            id=m.id,
            product_id=m.product_id,
            product_name=p_name,
            sku=p_sku,
            movement_type=m.movement_type,
            quantity_delta=m.quantity_delta,
            quantity_after=m.quantity_after,
            reason=m.reason,
            created_at=m.created_at
        )
        for m, p_name, p_sku in results
    ]
    return PaginatedResponse[InventoryMovementOut](
        items=items,
        total=total,
        page=page,
        page_size=page_size
    )
