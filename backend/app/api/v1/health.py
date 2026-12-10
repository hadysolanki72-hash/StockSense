"""StockSense Health & Readiness Probes."""

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session
from app.db.session import check_db_ready, get_db

router = APIRouter(tags=["Health"])


@router.get("/health", status_code=status.HTTP_200_OK)
def liveness():
    """Liveness probe indicating that the FastAPI container is alive."""
    return {"status": "ok", "service": "stocksense-api"}


@router.get("/health/ready")
def readiness(response: Response, db: Session = Depends(get_db)):
    """Readiness probe checking PostgreSQL database connectivity."""
    db_ok = check_db_ready(db)
    if not db_ok:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return {"status": "unhealthy", "database": "disconnected"}
    return {"status": "ready", "database": "connected"}
