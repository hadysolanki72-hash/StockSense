"""StockSense Security & Authentication Module.

Implements dual-mode JWT validation:
1. Clerk JWKS asymmetric signature verification (RS256)
2. Local development fallback (HS256 with Bcrypt)
"""

import time
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional
import bcrypt
import jwt
from jwt import PyJWKClient
from app.core.config import settings

# In-memory cached JWKS client for Clerk
_jwks_client: Optional[PyJWKClient] = None


def get_jwks_client() -> PyJWKClient:
    global _jwks_client
    if _jwks_client is None:
        if not settings.CLERK_JWKS_URL:
            raise ValueError("CLERK_JWKS_URL is not configured in settings")
        _jwks_client = PyJWKClient(settings.CLERK_JWKS_URL, cache_keys=True, max_cached_keys=16)
    return _jwks_client


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain password against a bcrypt hash."""
    try:
        plain_bytes = plain_password.encode("utf-8")[:72]
        return bcrypt.checkpw(plain_bytes, hashed_password.encode("utf-8"))
    except Exception:
        return False


def get_password_hash(password: str) -> str:
    """Hash a plain password for secure storage using bcrypt."""
    plain_bytes = password.encode("utf-8")[:72]
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(plain_bytes, salt).decode("utf-8")


def create_access_token(
    subject: str,
    extra_claims: Optional[Dict[str, Any]] = None,
    expires_delta: Optional[timedelta] = None
) -> str:
    """Create a signed JWT token for local development mode."""
    now = datetime.now(timezone.utc)
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

    payload: Dict[str, Any] = {
        "sub": subject,
        "iat": int(now.timestamp()),
        "nbf": int(now.timestamp()),
        "exp": int(expire.timestamp()),
        "iss": "stocksense-local-dev",
    }
    if extra_claims:
        payload.update(extra_claims)

    encoded_jwt = jwt.encode(payload, settings.SECRET_KEY, algorithm="HS256")
    return encoded_jwt


def verify_jwt_token(token: str) -> Dict[str, Any]:
    """Verify and decode a JWT token according to the active AUTH_MODE."""
    if settings.AUTH_MODE == "local_dev":
        try:
            payload = jwt.decode(
                token,
                settings.SECRET_KEY,
                algorithms=["HS256"],
                options={"verify_exp": True, "verify_nbf": True}
            )
            return payload
        except jwt.PyJWTError as e:
            raise ValueError(f"Invalid or expired local development token: {str(e)}")

    elif settings.AUTH_MODE == "clerk":
        try:
            jwks_client = get_jwks_client()
            signing_key = jwks_client.get_signing_key_from_jwt(token)
            decode_options: Dict[str, Any] = {
                "verify_exp": True,
                "verify_nbf": True,
            }
            if settings.CLERK_ISSUER:
                decode_options["verify_iss"] = True

            payload = jwt.decode(
                token,
                signing_key.key,
                algorithms=["RS256"],
                issuer=settings.CLERK_ISSUER,
                options=decode_options
            )

            # Check authorized party (azp) if configured
            if settings.CLERK_AUTHORIZED_PARTY and payload.get("azp"):
                if payload["azp"] != settings.CLERK_AUTHORIZED_PARTY:
                    raise ValueError(f"Unauthorized party: {payload.get('azp')}")

            return payload
        except Exception as e:
            raise ValueError(f"Clerk JWKS token verification failed: {str(e)}")

    else:
        raise ValueError(f"Unsupported AUTH_MODE: {settings.AUTH_MODE}")
