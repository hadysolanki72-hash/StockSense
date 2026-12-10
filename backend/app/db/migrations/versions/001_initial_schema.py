"""001_initial_schema

Initial migration creating 3NF tables, foreign keys, immutability triggers,
and PostgreSQL Row-Level Security (RLS) policies.

Revision ID: 001_initial_schema
Revises: None
Create Date: 2026-10-22
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB

revision = "001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # 1. tenants
    op.create_table(
        "tenants",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("business_name", sa.String(255), nullable=False),
        sa.Column("plan_tier", sa.String(50), nullable=False, server_default="free"),
        sa.Column("status", sa.String(50), nullable=False, server_default="active"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("status IN ('active', 'suspended')", name="check_tenant_status")
    )

    # 2. users
    op.create_table(
        "users",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("clerk_user_id", sa.String(255), nullable=False, unique=True),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("full_name", sa.String(255), nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False)
    )
    op.create_index("ix_users_email", "users", ["email"])
    op.create_index("ix_users_clerk_id", "users", ["clerk_user_id"])

    # 3. tenant_members
    op.create_table(
        "tenant_members",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("role", sa.String(50), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("role IN ('OWNER', 'CASHIER')", name="check_member_role"),
        sa.UniqueConstraint("tenant_id", "user_id", name="uq_tenant_member"),
        sa.UniqueConstraint("user_id", name="uq_user_single_tenant_v1")
    )

    # 4. tenant_invitations
    op.create_table(
        "tenant_invitations",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("role", sa.String(50), nullable=False, server_default="CASHIER"),
        sa.Column("token_hash", sa.String(255), unique=True, nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("accepted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_by", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("role = 'CASHIER'", name="check_invitation_role")
    )

    # 5. tenant_settings
    op.create_table(
        "tenant_settings",
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("currency", sa.String(10), nullable=False, server_default="INR"),
        sa.Column("timezone", sa.String(50), nullable=False, server_default="Asia/Kolkata"),
        sa.Column("tax_label", sa.String(50), nullable=False, server_default="GST"),
        sa.Column("tax_rate", sa.Numeric(5, 2), nullable=False, server_default="0.00"),
        sa.Column("tax_inclusive", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("invoice_prefix", sa.String(20), nullable=False, server_default="INV-"),
        sa.Column("address", sa.Text(), nullable=True),
        sa.Column("phone", sa.String(50), nullable=True),
        sa.Column("gstin_or_tax_id", sa.String(50), nullable=True),
        sa.Column("low_stock_default_threshold", sa.Integer(), nullable=False, server_default="10"),
        sa.Column("dead_stock_days", sa.Integer(), nullable=False, server_default="90"),
        sa.CheckConstraint("tax_rate >= 0", name="check_tax_rate_non_negative"),
        sa.CheckConstraint("low_stock_default_threshold >= 0", name="check_low_stock_threshold"),
        sa.CheckConstraint("dead_stock_days >= 1", name="check_dead_stock_days")
    )

    # 6. invoice_counters
    op.create_table(
        "invoice_counters",
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("next_number", sa.Integer(), nullable=False, server_default="1")
    )

    # 7. categories
    op.create_table(
        "categories",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("name", sa.String(100), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.UniqueConstraint("tenant_id", "id", name="uq_categories_tenant_id"),
        sa.UniqueConstraint("tenant_id", "name", name="uq_categories_tenant_name")
    )

    # 8. suppliers
    op.create_table(
        "suppliers",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("contact_name", sa.String(255), nullable=True),
        sa.Column("email", sa.String(255), nullable=True),
        sa.Column("phone", sa.String(50), nullable=True),
        sa.Column("address", sa.Text(), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.UniqueConstraint("tenant_id", "id", name="uq_suppliers_tenant_id"),
        sa.UniqueConstraint("tenant_id", "name", name="uq_suppliers_tenant_name")
    )

    # 9. products
    op.create_table(
        "products",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("sku", sa.String(100), nullable=False),
        sa.Column("barcode", sa.String(100), nullable=True),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("category_id", UUID(as_uuid=True), nullable=False),
        sa.Column("supplier_id", UUID(as_uuid=True), nullable=True),
        sa.Column("unit_price", sa.Numeric(12, 2), nullable=False, server_default="0.00"),
        sa.Column("cost_price", sa.Numeric(12, 2), nullable=True),
        sa.Column("stock_quantity", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("reorder_threshold", sa.Integer(), nullable=False, server_default="10"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default="true"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.UniqueConstraint("tenant_id", "id", name="uq_products_tenant_id"),
        sa.UniqueConstraint("tenant_id", "sku", name="uq_products_tenant_sku"),
        sa.ForeignKeyConstraint(
            ["tenant_id", "category_id"],
            ["categories.tenant_id", "categories.id"],
            name="fk_products_category_tenant",
            ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id", "supplier_id"],
            ["suppliers.tenant_id", "suppliers.id"],
            name="fk_products_supplier_tenant",
            ondelete="SET NULL"
        ),
        sa.CheckConstraint("unit_price >= 0", name="check_product_unit_price"),
        sa.CheckConstraint("cost_price IS NULL OR cost_price >= 0", name="check_product_cost_price"),
        sa.CheckConstraint("stock_quantity >= 0", name="check_product_stock_quantity"),
        sa.CheckConstraint("reorder_threshold >= 0", name="check_product_reorder_threshold")
    )
    op.create_index("ix_products_barcode", "products", ["tenant_id", "barcode"], unique=False)
    op.create_index("ix_products_name", "products", ["tenant_id", "name"])

    # 10. inventory_movements
    op.create_table(
        "inventory_movements",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("product_id", UUID(as_uuid=True), sa.ForeignKey("products.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("movement_type", sa.String(50), nullable=False),
        sa.Column("quantity_delta", sa.Integer(), nullable=False),
        sa.Column("quantity_after", sa.Integer(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column("reference_type", sa.String(50), nullable=True),
        sa.Column("reference_id", UUID(as_uuid=True), nullable=True),
        sa.Column("created_by", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "movement_type IN ('SALE', 'ADJUSTMENT', 'RESTOCK', 'REFUND', 'INITIAL')",
            name="check_movement_type"
        ),
        sa.CheckConstraint("quantity_delta != 0", name="check_movement_delta_nonzero"),
        sa.CheckConstraint("quantity_after >= 0", name="check_movement_quantity_after")
    )
    op.create_index("ix_movements_tenant_product", "inventory_movements", ["tenant_id", "product_id", "created_at"])

    # 11. sale_transactions
    op.create_table(
        "sale_transactions",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("invoice_number", sa.String(50), nullable=False),
        sa.Column("cashier_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("status", sa.String(50), nullable=False, server_default="COMPLETED"),
        sa.Column("kind", sa.String(50), nullable=False, server_default="SALE"),
        sa.Column("original_transaction_id", UUID(as_uuid=True), sa.ForeignKey("sale_transactions.id", ondelete="RESTRICT"), nullable=True),
        sa.Column("subtotal", sa.Numeric(12, 2), nullable=False),
        sa.Column("discount_total", sa.Numeric(12, 2), nullable=False, server_default="0.00"),
        sa.Column("tax_total", sa.Numeric(12, 2), nullable=False, server_default="0.00"),
        sa.Column("total_amount", sa.Numeric(12, 2), nullable=False),
        sa.Column("payment_method", sa.String(50), nullable=False),
        sa.Column("tax_rate_snapshot", sa.Numeric(5, 2), nullable=False),
        sa.Column("tax_inclusive_snapshot", sa.Boolean(), nullable=False),
        sa.Column("idempotency_key", sa.String(255), nullable=False),
        sa.Column("customer_name", sa.String(255), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.UniqueConstraint("tenant_id", "invoice_number", name="uq_sales_tenant_invoice"),
        sa.UniqueConstraint("tenant_id", "idempotency_key", name="uq_sales_tenant_idempotency"),
        sa.CheckConstraint("status IN ('COMPLETED', 'REFUNDED')", name="check_sale_status"),
        sa.CheckConstraint("kind IN ('SALE', 'REFUND')", name="check_sale_kind"),
        sa.CheckConstraint("payment_method IN ('CASH', 'CARD', 'UPI', 'OTHER')", name="check_sale_payment_method"),
        sa.CheckConstraint("subtotal >= 0", name="check_sale_subtotal_non_negative"),
        sa.CheckConstraint("discount_total >= 0", name="check_sale_discount_non_negative"),
        sa.CheckConstraint("tax_total >= 0", name="check_sale_tax_non_negative"),
        sa.CheckConstraint("total_amount >= 0", name="check_sale_total_non_negative")
    )
    op.create_index("ix_sales_tenant_date", "sale_transactions", ["tenant_id", "created_at"])

    # 12. sale_items
    op.create_table(
        "sale_items",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("transaction_id", UUID(as_uuid=True), sa.ForeignKey("sale_transactions.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("product_id", UUID(as_uuid=True), sa.ForeignKey("products.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("product_name_snapshot", sa.String(255), nullable=False),
        sa.Column("sku_snapshot", sa.String(100), nullable=False),
        sa.Column("quantity", sa.Integer(), nullable=False),
        sa.Column("unit_price_at_sale", sa.Numeric(12, 2), nullable=False),
        sa.Column("unit_cost_at_sale", sa.Numeric(12, 2), nullable=True),
        sa.Column("line_discount", sa.Numeric(12, 2), nullable=False, server_default="0.00"),
        sa.Column("line_total", sa.Numeric(12, 2), nullable=False),
        sa.CheckConstraint("quantity > 0", name="check_sale_item_quantity_positive"),
        sa.CheckConstraint("unit_price_at_sale >= 0", name="check_sale_item_price_non_negative"),
        sa.CheckConstraint("unit_cost_at_sale IS NULL OR unit_cost_at_sale >= 0", name="check_sale_item_cost_non_negative"),
        sa.CheckConstraint("line_discount >= 0", name="check_sale_item_discount_non_negative"),
        sa.CheckConstraint("line_total >= 0", name="check_sale_item_total_non_negative"),
        sa.CheckConstraint("line_total = (quantity * unit_price_at_sale) - line_discount", name="check_sale_item_math")
    )
    op.create_index("ix_sale_items_product", "sale_items", ["tenant_id", "product_id"])

    # 13. stock_alerts
    op.create_table(
        "stock_alerts",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("product_id", UUID(as_uuid=True), sa.ForeignKey("products.id", ondelete="CASCADE"), nullable=False),
        sa.Column("alert_type", sa.String(50), nullable=False),
        sa.Column("stock_at_trigger", sa.Integer(), nullable=False),
        sa.Column("triggered_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("resolved_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("alert_type IN ('LOW_STOCK', 'OUT_OF_STOCK')", name="check_alert_type")
    )
    # Partial unique index for unresolved alert
    op.create_index(
        "uq_unresolved_alert",
        "stock_alerts",
        ["tenant_id", "product_id", "alert_type"],
        unique=True,
        postgresql_where=sa.text("resolved_at IS NULL")
    )

    # 14. audit_logs
    op.create_table(
        "audit_logs",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("action", sa.String(100), nullable=False),
        sa.Column("entity_type", sa.String(100), nullable=False),
        sa.Column("entity_id", UUID(as_uuid=True), nullable=False),
        sa.Column("changes", JSONB, nullable=False, server_default="{}"),
        sa.Column("ip_address", sa.String(45), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False)
    )
    op.create_index("ix_audit_logs_action", "audit_logs", ["tenant_id", "action", "created_at"])

    # 15. Immutability Triggers
    op.execute("""
    CREATE OR REPLACE FUNCTION enforce_immutability()
    RETURNS TRIGGER AS $$
    BEGIN
        RAISE EXCEPTION 'Table % is strictly append-only. UPDATE and DELETE operations are prohibited.', TG_TABLE_NAME;
    END;
    $$ LANGUAGE plpgsql;

    CREATE TRIGGER trg_immutable_sale_transactions
    BEFORE UPDATE OR DELETE ON sale_transactions
    FOR EACH ROW EXECUTE FUNCTION enforce_immutability();

    CREATE TRIGGER trg_immutable_sale_items
    BEFORE UPDATE OR DELETE ON sale_items
    FOR EACH ROW EXECUTE FUNCTION enforce_immutability();

    CREATE TRIGGER trg_immutable_inventory_movements
    BEFORE UPDATE OR DELETE ON inventory_movements
    FOR EACH ROW EXECUTE FUNCTION enforce_immutability();

    CREATE TRIGGER trg_immutable_audit_logs
    BEFORE UPDATE OR DELETE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION enforce_immutability();
    """)

    # 16. Row-Level Security (RLS) Policies on all tenant-owned tables
    tenant_tables = [
        "tenant_invitations",
        "tenant_settings",
        "invoice_counters",
        "categories",
        "suppliers",
        "products",
        "inventory_movements",
        "sale_transactions",
        "sale_items",
        "stock_alerts",
        "audit_logs"
    ]

    for table in tenant_tables:
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY;")
        op.execute(f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY;")
        op.execute(f"""
        CREATE POLICY {table}_tenant_isolation_policy ON {table}
        FOR ALL
        USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
        WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
        """)


def downgrade() -> None:
    # Downgrades
    op.execute("DROP FUNCTION IF EXISTS enforce_immutability() CASCADE;")
    tables = [
        "audit_logs",
        "stock_alerts",
        "sale_items",
        "sale_transactions",
        "inventory_movements",
        "products",
        "suppliers",
        "categories",
        "invoice_counters",
        "tenant_settings",
        "tenant_invitations",
        "tenant_members",
        "users",
        "tenants"
    ]
    for table in tables:
        op.execute(f"DROP TABLE IF EXISTS {table} CASCADE;")
