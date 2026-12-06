import { readFile } from "node:fs/promises";
import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "./prisma.js";
import { recordStockMovement } from "./stock.js";

// Bulk product import from the catalogue files kept in the repository
// (server/catalog/categories.json and server/catalog/products.json).
//
// Rules, so an import is always safe to run again:
// - Only NEW products (by SKU) are created. A product whose SKU is already in
//   the shop is left exactly as it is; change it in Admin → Products.
// - A product without a price is skipped until a price is added to the file.
// - A missing category is created from categories.json. An existing category
//   only gets detail fields if it has none yet; fields set in the admin win.
// - New products start with 0 stock: they can still be ordered (Awaiting
//   Stock) and the team confirms with the supplier.

const CATALOG_DIR = new URL("../../catalog/", import.meta.url);

type FieldType = "text" | "number" | "select" | "boolean" | "textarea";

interface CatalogCategory {
  slug: string;
  name: string;
  specificationFields?: Array<{
    label: string;
    type?: FieldType;
    options?: string[];
    unit?: string;
    required?: boolean;
  }>;
}

interface CatalogProduct {
  sku: string;
  model?: string;
  name: string;
  category: string;
  price?: number | null;
  oldPrice?: number | null;
  description?: string;
  specifications?: Record<string, string | number | boolean>;
  images?: string[];
  featured?: boolean;
}

export interface CategoryPlan {
  slug: string;
  name: string;
  action: "create" | "add-fields" | "exists" | "missing";
  fieldCount: number;
}

export interface ProductPlan {
  sku: string;
  name: string;
  category: string;
  price: number | null;
  action: "create" | "exists" | "skip";
  reason?: string;
}

export interface ImportPlan {
  categories: CategoryPlan[];
  products: ProductPlan[];
  summary: { create: number; exists: number; skip: number };
}

async function readJson<T>(file: string): Promise<T> {
  const text = await readFile(new URL(file, CATALOG_DIR), "utf8");
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`server/catalog/${file} is not valid JSON.`);
  }
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function toFieldDefinitions(fields: CatalogCategory["specificationFields"] = []) {
  return fields.map((field) => ({
    key: slugify(field.label).replace(/-/g, "_"),
    label: field.label,
    type: field.type ?? "text",
    required: field.required ?? false,
    ...(field.options ? { options: field.options } : {}),
    ...(field.unit ? { unit: field.unit } : {}),
  }));
}

// Problems with a product entry, or null when it can be imported.
function productProblem(item: CatalogProduct): string | null {
  if (!item.sku?.trim()) return "No SKU.";
  if (!item.name?.trim()) return "No name.";
  if (!item.category?.trim()) return "No category.";
  if (item.price === null || item.price === undefined) return "No price yet.";
  if (!Number.isFinite(item.price) || item.price <= 0) return "Price must be a number above 0.";
  if (item.oldPrice != null && (!Number.isFinite(item.oldPrice) || item.oldPrice <= item.price)) {
    return "Old price must be higher than the price.";
  }
  if ((item.description ?? "").length > 5000) return "Description is longer than 5000 characters.";
  if ((item.images ?? []).length > 8) return "More than 8 images.";
  for (const url of item.images ?? []) {
    if (!/^(\/|https:\/\/)/.test(url)) return `Image "${url}" must start with / or https://.`;
  }
  return null;
}

async function loadCatalog() {
  const [categories, products] = await Promise.all([
    readJson<CatalogCategory[]>("categories.json"),
    readJson<CatalogProduct[]>("products.json"),
  ]);
  if (!Array.isArray(categories) || !Array.isArray(products)) {
    throw new Error("Catalogue files must each contain a list.");
  }
  return { categories, products };
}

export async function planCatalogImport(): Promise<ImportPlan> {
  const catalog = await loadCatalog();

  const existingCategories = await prisma.category.findMany({
    select: { slug: true, specificationFields: true },
  });
  const categoryBySlug = new Map(existingCategories.map((row) => [row.slug, row]));
  const catalogCategoryBySlug = new Map(catalog.categories.map((row) => [row.slug, row]));

  // Every category the products use, plus any listed in categories.json.
  const slugs = [...new Set([...catalog.categories.map((c) => c.slug), ...catalog.products.map((p) => p.category)])];
  const categories: CategoryPlan[] = slugs.map((slug) => {
    const fromFile = catalogCategoryBySlug.get(slug);
    const inShop = categoryBySlug.get(slug);
    const fieldCount = fromFile?.specificationFields?.length ?? 0;
    if (!inShop) {
      return { slug, name: fromFile?.name ?? slug, action: fromFile ? "create" : "missing", fieldCount };
    }
    const hasFields = Array.isArray(inShop.specificationFields) && inShop.specificationFields.length > 0;
    return { slug, name: fromFile?.name ?? slug, action: !hasFields && fieldCount > 0 ? "add-fields" : "exists", fieldCount };
  });
  const usableCategory = new Set(categories.filter((c) => c.action !== "missing").map((c) => c.slug));

  const skus = catalog.products.map((p) => p.sku?.trim()).filter(Boolean);
  const existingSkus = new Set(
    (
      await Promise.all([
        prisma.product.findMany({ where: { sku: { in: skus } }, select: { sku: true } }),
        prisma.productVariant.findMany({ where: { sku: { in: skus } }, select: { sku: true } }),
      ])
    )
      .flat()
      .map((row) => row.sku),
  );

  const seen = new Set<string>();
  const products: ProductPlan[] = catalog.products.map((item) => {
    const base = {
      sku: item.sku ?? "",
      name: item.name ?? "",
      category: item.category ?? "",
      price: typeof item.price === "number" ? item.price : null,
    };
    if (item.sku && existingSkus.has(item.sku)) return { ...base, action: "exists", reason: "Already in the shop." };
    const problem = productProblem(item);
    if (problem) return { ...base, action: "skip", reason: problem };
    if (seen.has(item.sku)) return { ...base, action: "skip", reason: "Same SKU appears twice in the file." };
    seen.add(item.sku);
    if (!usableCategory.has(item.category)) {
      return { ...base, action: "skip", reason: `Category "${item.category}" is not in the shop or categories.json.` };
    }
    return { ...base, action: "create" };
  });

  const count = (action: ProductPlan["action"]) => products.filter((p) => p.action === action).length;
  return { categories, products, summary: { create: count("create"), exists: count("exists"), skip: count("skip") } };
}

async function uniqueSlug(base: string) {
  const root = base || "product";
  for (let attempt = 0; attempt < 20; attempt++) {
    const candidate = attempt === 0 ? root : `${root}-${attempt + 1}`;
    const taken = await prisma.product.findUnique({ where: { slug: candidate }, select: { id: true } });
    if (!taken) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}

export async function runCatalogImport(actor: string) {
  const plan = await planCatalogImport();
  const catalog = await loadCatalog();
  const catalogCategoryBySlug = new Map(catalog.categories.map((row) => [row.slug, row]));

  // Categories first.
  for (const category of plan.categories) {
    const fromFile = catalogCategoryBySlug.get(category.slug);
    if (!fromFile) continue;
    const fields = toFieldDefinitions(fromFile.specificationFields) as Prisma.InputJsonValue;
    if (category.action === "create") {
      await prisma.category.create({
        data: { slug: fromFile.slug, name: fromFile.name, specificationFields: fields },
      });
    } else if (category.action === "add-fields") {
      await prisma.category.update({ where: { slug: fromFile.slug }, data: { specificationFields: fields } });
    }
  }

  const categoryIds = new Map(
    (await prisma.category.findMany({ select: { id: true, slug: true } })).map((row) => [row.slug, row.id]),
  );
  const toCreate = new Set(plan.products.filter((p) => p.action === "create").map((p) => p.sku));
  const created: string[] = [];
  const failed: Array<{ sku: string; reason: string }> = [];

  for (const item of catalog.products) {
    if (!toCreate.has(item.sku)) continue;
    toCreate.delete(item.sku);
    try {
      const price = new Prisma.Decimal(Math.round(item.price as number));
      const compareAtPrice = item.oldPrice ? new Prisma.Decimal(Math.round(item.oldPrice)) : null;
      const specifications = (item.specifications ?? {}) as Prisma.InputJsonValue;
      const slug = await uniqueSlug(slugify(item.name));

      await prisma.$transaction(
        async (tx) => {
          const product = await tx.product.create({
            data: {
              name: item.name.trim(),
              slug,
              sku: item.sku.trim(),
              description: item.description?.trim() || null,
              price,
              compareAtPrice,
              imageUrls: item.images ?? [],
              specifications,
              isActive: true,
              isFeatured: item.featured ?? false,
              categoryId: categoryIds.get(item.category)!,
            },
          });
          const variant = await tx.productVariant.create({
            data: {
              productId: product.id,
              sku: item.sku.trim(),
              modelNumber: item.model?.trim() || null,
              price,
              compareAtPrice,
              specifications,
              isActive: true,
            },
          });
          await tx.inventory.create({
            data: { productId: product.id, variantId: variant.id, quantity: 0, reservedQuantity: 0, reorderLevel: 2 },
          });
          await recordStockMovement(tx, product.id, 0, "OPENING", {
            note: "Created by catalogue import",
            actor,
          });
        },
        { maxWait: 10000, timeout: 20000 },
      );
      created.push(item.sku);
    } catch (error) {
      console.error(`Catalogue import failed for ${item.sku}:`, error);
      failed.push({ sku: item.sku, reason: "Could not be saved. Check the server log." });
    }
  }

  return { plan, created, failed };
}

// ---------------------------------------------------------------------------
// One-off corrections to products that are already in the shop, kept in
// server/catalog/updates.json. Each entry has a unique "id" and is applied
// once: the id is stored in the audit log (entity "CatalogUpdate"), so a
// later start skips it. Only the fields listed under "set" change;
// "specifications" are merged into the existing ones.

interface CatalogUpdate {
  id: string;
  sku: string;
  set: {
    name?: string;
    description?: string;
    price?: number;
    oldPrice?: number | null;
    specifications?: Record<string, string | number | boolean>;
    images?: string[];
  };
}

export async function applyCatalogUpdates(actor: string) {
  let updates: CatalogUpdate[];
  try {
    updates = await readJson<CatalogUpdate[]>("updates.json");
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") return { applied: [], skipped: [] };
    throw error;
  }

  const done = new Set(
    (await prisma.auditLog.findMany({ where: { entity: "CatalogUpdate" }, select: { entityId: true } })).map(
      (row) => row.entityId,
    ),
  );
  const applied: string[] = [];
  const skipped: Array<{ id: string; reason: string }> = [];

  for (const update of updates) {
    if (!update.id || done.has(update.id)) continue;
    const { set } = update;
    if (set.price !== undefined && (!Number.isFinite(set.price) || set.price <= 0)) {
      skipped.push({ id: update.id, reason: "Price must be a number above 0." });
      continue;
    }
    const product = await prisma.product.findUnique({
      where: { sku: update.sku },
      select: { id: true, specifications: true, variants: { select: { id: true, specifications: true } } },
    });
    if (!product) {
      skipped.push({ id: update.id, reason: `No product with SKU ${update.sku}.` });
      continue;
    }

    const merge = (current: unknown) =>
      ({
        ...((current && typeof current === "object" ? current : {}) as Record<string, unknown>),
        ...(set.specifications ?? {}),
      }) as Prisma.InputJsonValue;
    const price = set.price !== undefined ? new Prisma.Decimal(Math.round(set.price)) : undefined;
    const compareAtPrice =
      set.oldPrice === undefined ? undefined : set.oldPrice === null ? null : new Prisma.Decimal(Math.round(set.oldPrice));

    await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: product.id },
        data: {
          ...(set.name ? { name: set.name.trim() } : {}),
          ...(set.description !== undefined ? { description: set.description.trim() || null } : {}),
          ...(price ? { price } : {}),
          ...(compareAtPrice !== undefined ? { compareAtPrice } : {}),
          ...(set.images ? { imageUrls: set.images } : {}),
          ...(set.specifications ? { specifications: merge(product.specifications) } : {}),
        },
      });
      // Keep the product's variant(s) in step for price and details.
      for (const variant of product.variants) {
        await tx.productVariant.update({
          where: { id: variant.id },
          data: {
            ...(price ? { price } : {}),
            ...(compareAtPrice !== undefined ? { compareAtPrice } : {}),
            ...(set.specifications ? { specifications: merge(variant.specifications) } : {}),
          },
        });
      }
      await tx.auditLog.create({
        data: {
          actor,
          action: "catalog.update",
          entity: "CatalogUpdate",
          entityId: update.id,
          details: { sku: update.sku, fields: Object.keys(set) },
        },
      });
    });
    applied.push(update.id);
  }

  return { applied, skipped };
}
