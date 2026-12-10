"""StockSense Categories Router."""

from typing import List
from uuid import UUID
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app.core.tenant import TenantContext, get_tenant_context, get_tenant_session, require_role
from app.schemas.product import CategoryCreate, CategoryOut, CategoryUpdate
from app.services.inventory_service import InventoryService

router = APIRouter(tags=["Categories"])


@router.get("/categories", response_model=List[CategoryOut])
def list_categories(
    ctx: TenantContext = Depends(get_tenant_context),
    db: Session = Depends(get_tenant_session)
):
    return InventoryService.list_categories(db, ctx.tenant_id)


@router.post("/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
def create_category(
    data: CategoryCreate,
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    cat = InventoryService.create_category(db, ctx.tenant_id, ctx.user_id, data)
    return CategoryOut.model_validate(cat)


@router.patch("/categories/{category_id}", response_model=CategoryOut)
def update_category(
    category_id: UUID,
    data: CategoryUpdate,
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    cat = InventoryService.update_category(db, ctx.tenant_id, ctx.user_id, category_id, data)
    return CategoryOut.model_validate(cat)


@router.delete("/categories/{category_id}", status_code=status.HTTP_200_OK)
def delete_category(
    category_id: UUID,
    ctx: TenantContext = Depends(require_role(["OWNER"])),
    db: Session = Depends(get_tenant_session)
):
    InventoryService.delete_category(db, ctx.tenant_id, ctx.user_id, category_id)
    return {"message": "Category successfully deleted."}
