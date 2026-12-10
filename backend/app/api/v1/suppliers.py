"""StockSense Suppliers Router."""

from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.core.exceptions import NotFoundException
from app.core.tenant import TenantContext, get_tenant_context, get_tenant_session, require_role
from app.models.category import Category
from app.models.product import Product
from app.models.supplier import Supplier
from app.schemas.product import ProductOut, SupplierCreate, SupplierOut, SupplierUpdate
from app.services.inventory_service import InventoryService

router = APIRouter(tags=["Suppliers"])


@router.get("/suppliers", response_model=List[SupplierOut])
def list_suppliers(
    ctx: TenantContext = Depends(get_tenant_context),
    db: Session = Depends(get_tenant_session)
):
    return InventoryService.list_suppliers(db, ctx.tenant_id)


@router.post("/suppliers", response_model=SupplierOut, status_code=status.HTTP_201_CREATED)
def create_supplier(
    data: SupplierCreate,
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    supplier = InventoryService.create_supplier(db, ctx.tenant_id, ctx.user_id, data)
    return SupplierOut.model_validate(supplier)


@router.get("/suppliers/{supplier_id}", response_model=SupplierOut)
def get_supplier(
    supplier_id: UUID,
    ctx: TenantContext = Depends(get_tenant_context),
    db: Session = Depends(get_tenant_session)
):
    supplier = db.query(Supplier).filter(Supplier.tenant_id == ctx.tenant_id, Supplier.id == supplier_id).first()
    if not supplier:
        raise NotFoundException("Supplier not found")
    count = db.query(Product).filter(Product.tenant_id == ctx.tenant_id, Product.supplier_id == supplier_id).count()
    out = SupplierOut.model_validate(supplier)
    out.product_count = count
    return out


@router.patch("/suppliers/{supplier_id}", response_model=SupplierOut)
def update_supplier(
    supplier_id: UUID,
    data: SupplierUpdate,
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    supplier = InventoryService.update_supplier(db, ctx.tenant_id, ctx.user_id, supplier_id, data)
    return SupplierOut.model_validate(supplier)


@router.delete("/suppliers/{supplier_id}", status_code=status.HTTP_200_OK)
def delete_supplier(
    supplier_id: UUID,
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    InventoryService.delete_supplier(db, ctx.tenant_id, ctx.user_id, supplier_id)
    return {"message": "Supplier successfully deleted."}


@router.get("/suppliers/{supplier_id}/products")
def get_supplier_products(
    supplier_id: UUID,
    ctx: TenantContext = Depends(get_tenant_context),
    db: Session = Depends(get_tenant_session)
):
    supplier = db.query(Supplier).filter(Supplier.tenant_id == ctx.tenant_id, Supplier.id == supplier_id).first()
    if not supplier:
        raise NotFoundException("Supplier not found")

    products = (
        db.query(Product)
        .filter(Product.tenant_id == ctx.tenant_id, Product.supplier_id == supplier_id)
        .order_by(Product.name.asc())
        .all()
    )
    categories = {c.id: c.name for c in db.query(Category).filter(Category.tenant_id == ctx.tenant_id).all()}
    is_owner = (ctx.role == "OWNER")

    return [
        {
            "id": p.id,
            "sku": p.sku,
            "name": p.name,
            "category_name": categories.get(p.category_id, "General"),
            "unit_price": float(p.unit_price),
            "cost_price": float(p.cost_price) if (is_owner and p.cost_price is not None) else None,
            "stock_quantity": p.stock_quantity,
            "is_active": p.is_active
        }
        for p in products
    ]
