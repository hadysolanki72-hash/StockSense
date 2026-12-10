import csv
import json

products = []
with open('backend/app/db/walkmart_catalog.csv', 'r', encoding='utf-8') as f:
    reader = csv.DictReader(f)
    for i, row in enumerate(reader):
        category = row.get('category', 'General')
        cat_slug = category.lower().replace('&', '').replace(' ', '_')[:12]
        products.append({
            'id': f'prod_{i+1:04d}',
            'sku': row['sku'],
            'barcode': row['barcode'],
            'name': row['name'],
            'brand': row.get('brand', ''),
            'pack_size': row.get('pack_size', ''),
            'category_name': category,
            'category_id': f'cat_{cat_slug}',
            'supplier_name': row.get('supplier', 'Walkmart Wholesale'),
            'description': row.get('description', ''),
            'mrp': float(row.get('mrp', 0)),
            'unit_price': float(row.get('unit_price', 0)),
            'cost_price': float(row.get('cost_price', 0)),
            'stock_quantity': int(row.get('stock_quantity', 10)),
            'reorder_threshold': int(row.get('reorder_threshold', 5)),
            'is_active': True
        })

with open('frontend/src/lib/walkmart-products.json', 'w', encoding='utf-8') as f:
    json.dump(products, f, indent=2)

print(f'Successfully exported {len(products)} products to frontend/src/lib/walkmart-products.json')
