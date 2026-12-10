"""StockSense Core Configuration Settings.

Loads environment variables with Pydantic v2 and enforces security constraints.
"""

from typing import Any, List, Optional, Union
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Application Environment
    APP_ENV: str = Field(default="development", description="'development' | 'production' | 'test'")
    HOST: str = Field(default="0.0.0.0")
    PORT: int = Field(default=8000)

    # Authentication Configuration
    AUTH_MODE: str = Field(default="local_dev", description="'clerk' | 'local_dev'")
    SECRET_KEY: str = Field(
        default="stocksense_insecure_default_secret_key_change_me_in_production_32b",
        description="Used for signing local_dev JWT tokens"
    )
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=60 * 24)  # 24 hours

    # Clerk Authentication
    CLERK_SECRET_KEY: Optional[str] = Field(default=None)
    CLERK_PUBLISHABLE_KEY: Optional[str] = Field(default=None)
    CLERK_JWKS_URL: Optional[str] = Field(default=None)
    CLERK_ISSUER: Optional[str] = Field(default=None)
    CLERK_AUTHORIZED_PARTY: Optional[str] = Field(default=None)

    # Database Configuration
    DATABASE_URL: str = Field(
        default="postgresql+psycopg://postgres:postgrespassword@localhost:5432/stocksense"
    )
    DATABASE_URL_TEST: Optional[str] = Field(
        default="postgresql+psycopg://postgres:postgrespassword@localhost:5432/stocksense_test"
    )

    # CORS and Security
    ALLOWED_ORIGINS: Union[List[str], str] = Field(
        default=[
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "https://stocksense-saas.web.app",
            "https://stocksense-saas.firebaseapp.com"
        ]
    )
    PLATFORM_ADMIN_IDENTITIES: Union[List[str], str] = Field(
        default=["admin@stocksense.io", "admin@stocksense.local"]
    )

    @field_validator("ALLOWED_ORIGINS", "PLATFORM_ADMIN_IDENTITIES")
    @classmethod
    def parse_str_list(cls, v: Any) -> List[str]:
        if isinstance(v, str):
            v = v.strip()
            if v.startswith("[") and v.endswith("]"):
                import json
                try:
                    return json.loads(v)
                except Exception:
                    pass
            return [x.strip() for x in v.split(",") if x.strip()]
        return list(v)

    @field_validator("AUTH_MODE")
    @classmethod
    def validate_auth_mode(cls, v: str, info) -> str:
        mode = v.lower()
        if mode not in ("clerk", "local_dev"):
            raise ValueError(f"AUTH_MODE must be either 'clerk' or 'local_dev', got: {v}")
        return mode

    def model_post_init(self, __context) -> None:
        if self.AUTH_MODE == "local_dev" and self.APP_ENV == "production":
            raise RuntimeError(
                "CRITICAL SECURITY VIOLATION: AUTH_MODE cannot be set to 'local_dev' "
                "when APP_ENV is 'production'. Configure Clerk credentials or switch APP_ENV."
            )

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )


settings = Settings()
