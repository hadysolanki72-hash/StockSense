"""StockSense API v1 Consolidated Router."""

from fastapi import APIRouter
from app.api.v1 import (
    admin,
    alerts,
    analytics,
    auth,
    business,
    categories,
    dashboard,
    health,
    products,
    reports,
    sales,
    suppliers
)

api_v1_router = APIRouter(prefix="/api/v1")

# Mount all endpoint groups under /api/v1
api_v1_router.include_router(health.router)
api_v1_router.include_router(auth.router)
api_v1_router.include_router(business.router)
api_v1_router.include_router(products.router)
api_v1_router.include_router(categories.router)
api_v1_router.include_router(suppliers.router)
api_v1_router.include_router(sales.router)
api_v1_router.include_router(alerts.router)
api_v1_router.include_router(dashboard.router)
api_v1_router.include_router(analytics.router)
api_v1_router.include_router(reports.router)
api_v1_router.include_router(admin.router)
