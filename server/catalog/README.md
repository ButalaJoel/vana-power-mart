# Product catalogue

Products are added in bulk from these two files, then imported from the admin
(**Admin → Import catalogue**). The admin page shows what will happen before
anything changes.

## The standard for every product

| Field | Rule |
|---|---|
| `name` | Brand + product + key feature + colour (model). |
| `category` | Slug of an existing category, or one listed in `categories.json`. |
| `price` | **Our** selling price in UGX. Leave `null` until it is known: the product is skipped. |
| `oldPrice` | Optional. Only a real former price, and higher than `price`. |
| `description` | 2–4 sentences in our own words. Never copied from other shops. No claims we cannot back. |
| `specifications` | Keys match the category's detail fields (e.g. "Colour"). Only confirmed facts; leave unknown ones out. |
| `images` | Supplier poster first, unchanged, then real photos. Files go in `public/products/<category>/<product>/`. |
| `sku` / `model` | The manufacturer's model number. The SKU must be unique. |

## What an import does

- Creates products whose SKU is not in the shop yet. Existing products are never changed:
  edit them in Admin → Products.
- Creates missing categories from `categories.json` with their detail fields.
- New products start with 0 stock. They can still be ordered (Awaiting Stock);
  the team confirms with the supplier.
- Safe to run again: it only adds what is new. Every import is in the audit log.

## Changing products that are already in the shop

Add an entry to `updates.json`:

```json
{ "id": "2026-12-06-what-changed", "sku": "PT-3300", "set": { "price": 1650000, "specifications": { "Warranty": "1 year" } } }
```

- `id` must be new and unique; each update runs **once** (recorded in the audit log).
- `set` can contain `name`, `description`, `price`, `oldPrice`, `specifications` (merged into the
  existing ones) and `images`. Nothing else changes.
- Small changes can also be made by hand in Admin → Products.
