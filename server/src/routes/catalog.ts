import { Router } from "express";
import { audit } from "../lib/audit.js";
import { planCatalogImport, runCatalogImport } from "../lib/catalogImport.js";
import { requireAdmin, type AuthenticatedAdminRequest } from "../middleware/requireAdmin.js";

// Admin: bulk import from server/catalog/*.json. Preview first, then import.
const catalogRouter = Router();

catalogRouter.use(requireAdmin);

// GET /api/catalog/preview — what an import would do, without changing anything.
catalogRouter.get("/preview", async (_req, res) => {
  try {
    res.json({ success: true, data: await planCatalogImport() });
  } catch (error) {
    console.error("Catalogue preview failed:", error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Unable to read the catalogue.",
    });
  }
});

// POST /api/catalog/import — create the new categories and products.
catalogRouter.post("/import", async (req, res) => {
  const actor = (req as AuthenticatedAdminRequest).admin?.email ?? "admin";
  try {
    const result = await runCatalogImport(actor);
    await audit(actor, "catalog.import", "Product", null, {
      created: result.created,
      failed: result.failed,
    });
    res.json({ success: true, data: result });
  } catch (error) {
    console.error("Catalogue import failed:", error);
    res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : "Unable to import the catalogue.",
    });
  }
});

export default catalogRouter;
