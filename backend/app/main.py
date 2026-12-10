"""StockSense FastAPI Application Entrypoint.

Configures request tracing, CORS, security headers, rate limiting, and v1 routers.
"""

import time
import uuid
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from app.api.v1.router import api_v1_router
from app.core.config import settings
from app.core.exceptions import register_exception_handlers

# Rate limiter setup
limiter = Limiter(key_func=get_remote_address, default_limits=["120/minute"])


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Enforce startup security constraints
    if settings.AUTH_MODE == "local_dev" and settings.APP_ENV == "production":
        raise RuntimeError(
            "FATAL: Application refusing to start with AUTH_MODE='local_dev' in 'production' environment."
        )
    # Ensure database schema is initialized
    from app.db.base import Base
    from app.db.session import engine
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="StockSense API",
    description="Multi-Tenant Inventory Management & Point of Sale SaaS Platform",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS Policy
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "Content-Type"],
)


@app.middleware("http")
async def request_context_middleware(request: Request, call_next):
    """Assigns unique request_id and supports Private Network Access from live web app."""
    if request.method == "OPTIONS" and request.headers.get("access-control-request-private-network"):
        response = JSONResponse(content={"status": "ok"}, status_code=200)
        origin = request.headers.get("origin")
        if origin and (origin in settings.ALLOWED_ORIGINS or any(origin.endswith(d) for d in [".web.app", ".firebaseapp.com"])):
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Credentials"] = "true"
            response.headers["Access-Control-Allow-Methods"] = "*"
            response.headers["Access-Control-Allow-Headers"] = "*"
            response.headers["Access-Control-Allow-Private-Network"] = "true"
        return response

    req_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    request.state.request_id = req_id

    start_time = time.time()
    response = await call_next(request)
    duration = time.time() - start_time

    response.headers["X-Request-ID"] = req_id
    response.headers["X-Response-Time"] = f"{duration:.4f}s"
    if request.headers.get("access-control-request-private-network"):
        response.headers["Access-Control-Allow-Private-Network"] = "true"
    return response


# Register standardized JSON error handlers
register_exception_handlers(app)

# Mount consolidated v1 API routes
app.include_router(api_v1_router)


@app.get("/", include_in_schema=False)
def root():
    return {
        "service": "StockSense Platform API",
        "version": "1.0.0",
        "status": "operational",
        "documentation": "/docs",
        "auth_mode": settings.AUTH_MODE
    }
