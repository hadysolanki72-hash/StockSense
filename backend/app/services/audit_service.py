"""StockSense Forensic Audit Logging Service."""

from typing import Any, Dict, Optional
from uuid import UUID
from sqlalchemy.orm import Session
from app.models.audit import AuditLog


class AuditService:
    @staticmethod
    def log_event(
        db: Session,
        tenant_id: UUID,
        user_id: UUID,
        action: str,
        entity_type: str,
        entity_id: UUID,
        changes: Optional[Dict[str, Any]] = None,
        ip_address: Optional[str] = None
    ) -> AuditLog:
        """Record an append-only audit log row for any write operation."""
        # Sanitize any accidental sensitive fields
        sanitized_changes = {}
        if changes:
            for k, v in changes.items():
                if any(secret_term in k.lower() for secret_term in ("password", "token", "secret", "key")):
                    continue
                sanitized_changes[k] = v

        audit_entry = AuditLog(
            tenant_id=tenant_id,
            user_id=user_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            changes=sanitized_changes,
            ip_address=ip_address
        )
        db.add(audit_entry)
        return audit_entry
