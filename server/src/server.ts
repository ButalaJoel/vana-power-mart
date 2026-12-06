import 'dotenv/config'
// Import the Express application using the ESM-compatible file extension.
import app from './app.js'
import { BRAND_NAME } from './lib/brand.js'
import { applyCatalogUpdates, runCatalogImport } from './lib/catalogImport.js'

// Refuse to start a live shop with settings that would put money or
// accounts at risk. Only applies when NODE_ENV=production.
function checkProductionSettings() {
  if (process.env.NODE_ENV !== 'production') return

  const problems: string[] = []
  if ((process.env.JWT_SECRET ?? '').length < 32) {
    problems.push('JWT_SECRET must be at least 32 random characters.')
  }
  if (process.env.PAYMENT_PROVIDER === 'simulator' && process.env.ALLOW_PAYMENT_SIMULATOR !== 'true') {
    problems.push(
      'PAYMENT_PROVIDER=simulator marks orders as paid without real money. ' +
        'Use "gateway" or leave it empty (set ALLOW_PAYMENT_SIMULATOR=true only on a test server).',
    )
  }
  if (process.env.PAYMENT_PROVIDER === 'gateway' && !process.env.PAYMENT_WEBHOOK_SECRET) {
    problems.push('PAYMENT_WEBHOOK_SECRET is required with PAYMENT_PROVIDER=gateway.')
  }
  if (!process.env.CORS_ORIGINS) problems.push('CORS_ORIGINS must list your live website address.')

  if (problems.length) {
    console.error('Not starting: fix these settings in server/.env first:\n- ' + problems.join('\n- '))
    process.exit(1)
  }
}

checkProductionSettings()

// Use the configured port, or default to 4000 locally.
const PORT = Number(process.env.PORT) || 4000

// Start listening for incoming API requests.
app.listen(PORT, () => {
  console.log(`${BRAND_NAME} API running at http://localhost:${PORT}`)
  void autoImportCatalog()
})

// After each deploy, add any NEW priced products from server/catalog to the
// shop. Same safe rules as Admin → Import catalogue: existing products are
// never changed and unpriced ones are skipped. Set CATALOG_AUTO_IMPORT=false
// to turn this off and import only from the admin page.
async function autoImportCatalog() {
  if (process.env.CATALOG_AUTO_IMPORT === 'false') return
  try {
    const { created, failed, plan } = await runCatalogImport('auto-import')
    if (created.length || failed.length) {
      const { audit } = await import('./lib/audit.js')
      await audit('auto-import', 'catalog.import', 'Product', null, { created, failed })
    }
    console.log(
      `Catalogue: ${created.length} added, ${plan.summary.exists} already in shop, ${plan.summary.skip} skipped` +
        (failed.length ? `, ${failed.length} failed (${failed.map((f) => f.sku).join(', ')})` : ''),
    )
  } catch (error) {
    console.error('Catalogue auto-import failed:', error)
  }
  try {
    const { applied, skipped } = await applyCatalogUpdates('auto-import')
    if (applied.length || skipped.length) {
      console.log(
        `Catalogue updates: ${applied.length} applied` +
          (skipped.length ? `, ${skipped.length} skipped (${skipped.map((s) => `${s.id}: ${s.reason}`).join('; ')})` : ''),
      )
    }
  } catch (error) {
    console.error('Catalogue updates failed:', error)
  }
}
