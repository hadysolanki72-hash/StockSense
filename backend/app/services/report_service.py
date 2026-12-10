"""StockSense Regulatory Reporting & Data Export Service.

Features:
- Streaming CSV export with spreadsheet formula-injection sanitization
- Server-side PDF document generation via ReportLab with corporate ledger aesthetics
"""

import csv
import io
from datetime import datetime, timezone
from typing import Generator, List, Optional
from uuid import UUID
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.platypus import (
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from sqlalchemy.orm import Session
from app.models.category import Category
from app.models.product import Product
from app.models.sale import SaleItem, SaleTransaction
from app.models.tenant import Tenant, TenantSettings


def sanitize_csv_cell(value: any) -> str:
    """Escapes formula-injection characters (=, +, -, @) to prevent remote command execution in Excel."""
    s = str(value) if value is not None else ""
    if s and s[0] in ("=", "+", "-", "@"):
        return f"'{s}"
    return s


class ReportService:
    # =========================================================================
    # CSV EXPORTS (Streaming & Sanitized)
    # =========================================================================
    @staticmethod
    def stream_inventory_csv(db: Session, tenant_id: UUID) -> Generator[str, None, None]:
        output = io.StringIO()
        writer = csv.writer(output)

        # UTF-8 BOM for Microsoft Excel compatibility
        yield "\ufeff"

        writer.writerow(["SKU", "Barcode", "Product Name", "Category", "Selling Price", "Cost Price", "Stock Quantity", "Reorder Threshold", "Status"])
        yield output.getvalue()
        output.seek(0)
        output.truncate(0)

        categories = {c.id: c.name for c in db.query(Category).filter(Category.tenant_id == tenant_id).all()}
        products = (
            db.query(Product)
            .filter(Product.tenant_id == tenant_id, Product.is_active.is_(True))
            .order_by(Product.name.asc())
            .yield_per(200)
        )

        for p in products:
            status = "Out of Stock" if p.stock_quantity == 0 else ("Low Stock" if p.stock_quantity <= p.reorder_threshold else "In Stock")
            writer.writerow([
                sanitize_csv_cell(p.sku),
                sanitize_csv_cell(p.barcode or ""),
                sanitize_csv_cell(p.name),
                sanitize_csv_cell(categories.get(p.category_id, "General")),
                sanitize_csv_cell(f"{p.unit_price:.2f}"),
                sanitize_csv_cell(f"{p.cost_price:.2f}" if p.cost_price is not None else "n/a"),
                sanitize_csv_cell(p.stock_quantity),
                sanitize_csv_cell(p.reorder_threshold),
                status
            ])
            yield output.getvalue()
            output.seek(0)
            output.truncate(0)

    @staticmethod
    def stream_sales_csv(db: Session, tenant_id: UUID, from_date: Optional[datetime] = None, to_date: Optional[datetime] = None) -> Generator[str, None, None]:
        output = io.StringIO()
        writer = csv.writer(output)

        yield "\ufeff"
        writer.writerow(["Invoice Number", "Date & Time", "Kind", "Payment Method", "Subtotal", "Discount", "Tax", "Grand Total", "Customer Name"])
        yield output.getvalue()
        output.seek(0)
        output.truncate(0)

        query = db.query(SaleTransaction).filter(SaleTransaction.tenant_id == tenant_id)
        if from_date:
            query = query.filter(SaleTransaction.created_at >= from_date)
        if to_date:
            query = query.filter(SaleTransaction.created_at <= to_date)

        sales = query.order_by(SaleTransaction.created_at.desc()).yield_per(200)
        for s in sales:
            writer.writerow([
                sanitize_csv_cell(s.invoice_number),
                sanitize_csv_cell(s.created_at.strftime("%Y-%m-%d %H:%M:%S")),
                s.kind,
                s.payment_method,
                sanitize_csv_cell(f"{s.subtotal:.2f}"),
                sanitize_csv_cell(f"{s.discount_total:.2f}"),
                sanitize_csv_cell(f"{s.tax_total:.2f}"),
                sanitize_csv_cell(f"{s.total_amount:.2f}"),
                sanitize_csv_cell(s.customer_name or "")
            ])
            yield output.getvalue()
            output.seek(0)
            output.truncate(0)

    # =========================================================================
    # PDF GENERATION (ReportLab)
    # =========================================================================
    @staticmethod
    def generate_inventory_pdf(db: Session, tenant_id: UUID) -> bytes:
        tenant = db.query(Tenant).filter(Tenant.id == tenant_id).first()
        settings = db.query(TenantSettings).filter(TenantSettings.tenant_id == tenant_id).first()
        categories = {c.id: c.name for c in db.query(Category).filter(Category.tenant_id == tenant_id).all()}
        products = db.query(Product).filter(Product.tenant_id == tenant_id, Product.is_active.is_(True)).order_by(Product.name.asc()).all()

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter, leftMargin=36, rightMargin=36, topMargin=36, bottomMargin=36)
        elements = []

        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            "DocTitle",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=18,
            leading=22,
            textColor=colors.HexColor("#4338CA")
        )
        subtitle_style = ParagraphStyle(
            "DocSubTitle",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=10,
            leading=14,
            textColor=colors.HexColor("#5B6663")
        )

        biz_name = tenant.business_name if tenant else "StockSense"
        currency = settings.currency if settings else "INR"

        elements.append(Paragraph(f"<b>{biz_name}</b> - Inventory Valuation Report", title_style))
        elements.append(Paragraph(f"Generated on {datetime.now(timezone.utc).strftime('%d %B %Y, %H:%M UTC')} | Currency: {currency}", subtitle_style))
        elements.append(Spacer(1, 14))

        # Build table
        table_data = [["SKU", "Product Name", "Category", "Stock", "Unit Price", "Value (Retail)"]]
        for p in products:
            val = float(p.unit_price) * p.stock_quantity
            table_data.append([
                p.sku,
                p.name[:28],
                categories.get(p.category_id, "General"),
                str(p.stock_quantity),
                f"{p.unit_price:.2f}",
                f"{val:.2f}"
            ])

        t = Table(table_data, colWidths=[80, 160, 90, 50, 70, 90], repeatRows=1)
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#4338CA")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, 0), 9),
            ("BOTTOMPADDING", (0, 0), (-1, 0), 6),
            ("TOPPADDING", (0, 0), (-1, 0), 6),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F7F6F2")]),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#E3E0D6")),
            ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
            ("FONTSIZE", (0, 1), (-1, -1), 8),
            ("ALIGN", (3, 1), (-1, -1), "RIGHT"),
        ]))
        elements.append(t)

        doc.build(elements)
        buffer.seek(0)
        return buffer.getvalue()

    @staticmethod
    def generate_invoice_pdf(db: Session, tenant_id: UUID, sale_id: UUID) -> bytes:
        sale = db.query(SaleTransaction).filter(SaleTransaction.tenant_id == tenant_id, SaleTransaction.id == sale_id).first()
        if not sale:
            raise NotFoundException("Sale transaction not found")

        tenant = db.query(Tenant).filter(Tenant.id == tenant_id).first()
        settings = db.query(TenantSettings).filter(TenantSettings.tenant_id == tenant_id).first()

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter, leftMargin=36, rightMargin=36, topMargin=36, bottomMargin=36)
        elements = []

        styles = getSampleStyleSheet()
        title_style = ParagraphStyle(
            "InvTitle",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=16,
            leading=20,
            textColor=colors.HexColor("#4338CA")
        )
        meta_style = ParagraphStyle(
            "InvMeta",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=9,
            leading=13,
            textColor=colors.HexColor("#14201F")
        )

        biz_name = tenant.business_name if tenant else "StockSense"
        elements.append(Paragraph(f"<b>{biz_name}</b>", title_style))
        if settings and settings.address:
            elements.append(Paragraph(settings.address, meta_style))
        if settings and settings.gstin_or_tax_id:
            elements.append(Paragraph(f"GSTIN / Tax ID: {settings.gstin_or_tax_id}", meta_style))

        elements.append(Spacer(1, 10))
        elements.append(Paragraph(f"<b>Invoice #:</b> {sale.invoice_number} | <b>Date:</b> {sale.created_at.strftime('%d %b %Y %H:%M')}", meta_style))
        elements.append(Paragraph(f"<b>Payment Method:</b> {sale.payment_method} | <b>Tender:</b> Recorded Only", meta_style))
        elements.append(Spacer(1, 14))

        # Items Table
        table_data = [["Item Description", "SKU", "Qty", "Price", "Discount", "Total"]]
        for item in sale.items:
            table_data.append([
                item.product_name_snapshot,
                item.sku_snapshot,
                str(item.quantity),
                f"{item.unit_price_at_sale:.2f}",
                f"{item.line_discount:.2f}",
                f"{item.line_total:.2f}"
            ])

        # Summary rows
        table_data.append(["", "", "", "", "Subtotal:", f"{sale.subtotal:.2f}"])
        if sale.discount_total > 0:
            table_data.append(["", "", "", "", "Discount:", f"-{sale.discount_total:.2f}"])
        if sale.tax_total > 0:
            tax_label = settings.tax_label if settings else "Tax"
            table_data.append(["", "", "", "", f"{tax_label} ({sale.tax_rate_snapshot}%):", f"{sale.tax_total:.2f}"])
        table_data.append(["", "", "", "", "Grand Total:", f"{sale.total_amount:.2f}"])

        t = Table(table_data, colWidths=[180, 90, 40, 70, 70, 90])
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#4338CA")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, 0), 9),
            ("GRID", (0, 0), (-1, len(sale.items)), 0.5, colors.HexColor("#E3E0D6")),
            ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
            ("FONTSIZE", (0, 1), (-1, -1), 8),
            ("ALIGN", (2, 0), (-1, -1), "RIGHT"),
            ("FONTNAME", (4, len(sale.items) + 1), (-1, -1), "Helvetica-Bold"),
        ]))
        elements.append(t)

        elements.append(Spacer(1, 20))
        footer_style = ParagraphStyle(
            "Footer",
            parent=styles["Normal"],
            fontName="Helvetica-Oblique",
            fontSize=8,
            textColor=colors.HexColor("#5B6663"),
            alignment=1
        )
        elements.append(Paragraph("Payment is recorded only; StockSense does not process payments.", footer_style))

        doc.build(elements)
        buffer.seek(0)
        return buffer.getvalue()
