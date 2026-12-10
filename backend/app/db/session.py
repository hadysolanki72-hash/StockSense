"""StockSense Database Session & Connection Pool Management.

Manages PostgreSQL connection lifecycle and transaction-local RLS contexts.
"""

import socket
from urllib.parse import urlparse
from typing import Generator, Optional
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker
from app.core.config import settings

def is_db_available(url_str: str) -> bool:
    if not url_str or "sqlite" in url_str:
        return True
    try:
        parsed = urlparse(url_str)
        host = parsed.hostname or "127.0.0.1"
        port = parsed.port or 5432
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        s.settimeout(0.5)
        res = s.connect_ex((host, port))
        s.close()
        return res == 0
    except Exception:
        return False

def get_engine():
    configured_url = settings.DATABASE_URL
    if configured_url and "postgresql" in configured_url and is_db_available(configured_url):
        return create_engine(
            configured_url,
            pool_pre_ping=True,
            pool_size=10,
            max_overflow=20,
            future=True
        )
    else:
        # Fallback to local SQLite file for zero-config local execution when PostgreSQL daemon is offline
        sqlite_url = "sqlite:///./stocksense.db"
        return create_engine(
            sqlite_url,
            connect_args={"check_same_thread": False},
            future=True
        )

# Construct engine with connection health checks
engine = get_engine()

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
    expire_on_commit=False
)


def set_tenant_context(
    session: Session,
    tenant_id: str,
    user_id: str,
    role: str
) -> None:
    """Set transaction-local session variables for PostgreSQL RLS and audit trails.

    The third parameter 'true' in set_config makes the setting transaction-local
    (equivalent to SET LOCAL). When the transaction ends, the configuration is
    automatically cleared, preventing cross-tenant leakage across pooled connections.
    """
    bind = session.get_bind()
    if bind.dialect.name == "sqlite":
        session.info["app.current_tenant_id"] = str(tenant_id)
        session.info["app.current_user_id"] = str(user_id)
        session.info["app.current_role"] = str(role)
        return

    session.execute(
        text("SELECT set_config('app.current_tenant_id', :tenant_id, true)"),
        {"tenant_id": str(tenant_id)}
    )
    session.execute(
        text("SELECT set_config('app.current_user_id', :user_id, true)"),
        {"user_id": str(user_id)}
    )
    session.execute(
        text("SELECT set_config('app.current_role', :role, true)"),
        {"role": str(role)}
    )


def clear_tenant_context(session: Session) -> None:
    """Explicitly reset transaction-local context."""
    bind = session.get_bind()
    if bind.dialect.name == "sqlite":
        session.info.pop("app.current_tenant_id", None)
        session.info.pop("app.current_user_id", None)
        session.info.pop("app.current_role", None)
        return

    session.execute(text("SELECT set_config('app.current_tenant_id', '', true)"))
    session.execute(text("SELECT set_config('app.current_user_id', '', true)"))
    session.execute(text("SELECT set_config('app.current_role', '', true)"))


def get_db() -> Generator[Session, None, None]:
    """Yield a raw database session without tenant context (for auth, health, admin)."""
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


def check_db_ready(session: Optional[Session] = None) -> bool:
    """Healthcheck probe verifying database connectivity."""
    try:
        if session is not None:
            session.execute(text("SELECT 1"))
            return True
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception:
        return False
