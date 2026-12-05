import { useCallback, useEffect, useState } from 'react'
import { RefreshCw, Upload } from 'lucide-react'
import { apiRequest, formatUGX } from '../../lib/api'
import { Badge, Card, Empty, ErrorNote, LoadingRows, PageHeader, primaryButton, secondaryButton } from '../../components/admin/ui'

// Bulk import from the catalogue files in the repository
// (server/catalog/categories.json and products.json).
// Shows what will happen first; nothing changes until "Import" is clicked.

interface CategoryPlan {
  slug: string
  name: string
  action: 'create' | 'add-fields' | 'exists' | 'missing'
  fieldCount: number
}

interface ProductPlan {
  sku: string
  name: string
  category: string
  price: number | null
  action: 'create' | 'exists' | 'skip'
  reason?: string
}

interface ImportPlan {
  categories: CategoryPlan[]
  products: ProductPlan[]
  summary: { create: number; exists: number; skip: number }
}

const PRODUCT_BADGE = {
  create: <Badge tone="green">Will be added</Badge>,
  exists: <Badge tone="gray">Already in shop</Badge>,
  skip: <Badge tone="amber">Skipped</Badge>,
}

const CATEGORY_TEXT: Record<CategoryPlan['action'], string> = {
  create: 'New category, will be created',
  'add-fields': 'Exists, detail fields will be added',
  exists: 'Already in shop',
  missing: 'Not found: add it to categories.json',
}

export function AdminCatalogImportPage() {
  const [plan, setPlan] = useState<ImportPlan | null>(null)
  const [loading, setLoading] = useState(true)
  const [importing, setImporting] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const loadPlan = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const result = await apiRequest<{ data: ImportPlan }>('/api/catalog/preview', { auth: true })
      setPlan(result.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read the catalogue.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadPlan()
  }, [loadPlan])

  async function runImport() {
    if (!plan || plan.summary.create === 0) return
    if (!window.confirm(`Add ${plan.summary.create} product(s) to the live shop?`)) return
    setImporting(true)
    setError('')
    setMessage('')
    try {
      const result = await apiRequest<{ data: { created: string[]; failed: Array<{ sku: string; reason: string }> } }>(
        '/api/catalog/import',
        { method: 'POST', auth: true },
      )
      const { created, failed } = result.data
      setMessage(
        `Added ${created.length} product(s).` +
          (failed.length ? ` ${failed.length} failed: ${failed.map((f) => f.sku).join(', ')}.` : ''),
      )
      await loadPlan()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed.')
    } finally {
      setImporting(false)
    }
  }

  const changes = plan ? plan.summary.create + plan.categories.filter((c) => c.action === 'create' || c.action === 'add-fields').length : 0

  return (
    <div className="space-y-6">
      <PageHeader
        section="Catalogue"
        title="Import catalogue"
        text="Adds new products from the catalogue file in the code (server/catalog/products.json). Products already in the shop are never changed here, and products without a price are skipped. New products start at 0 stock and can still be ordered."
        action={
          <div className="flex gap-2">
            <button type="button" onClick={() => void loadPlan()} className={secondaryButton} disabled={loading}>
              <RefreshCw size={16} /> Check again
            </button>
            <button
              type="button"
              onClick={() => void runImport()}
              className={primaryButton}
              disabled={loading || importing || !plan || plan.summary.create === 0}
            >
              <Upload size={16} />
              {importing ? 'Importing…' : `Import ${plan?.summary.create ?? 0} product(s)`}
            </button>
          </div>
        }
      />

      <ErrorNote message={error} />
      {message && (
        <p role="status" className="rounded-lg bg-[#E6F4EA] p-3 text-sm text-[#166534]">
          {message}
        </p>
      )}

      {loading ? (
        <Card><LoadingRows /></Card>
      ) : plan ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Card className="p-4"><p className="text-sm text-[#64756A]">Will be added</p><p className="text-2xl font-bold text-[#166534]">{plan.summary.create}</p></Card>
            <Card className="p-4"><p className="text-sm text-[#64756A]">Already in shop</p><p className="text-2xl font-bold text-[#17241C]">{plan.summary.exists}</p></Card>
            <Card className="p-4"><p className="text-sm text-[#64756A]">Skipped (fix in file)</p><p className="text-2xl font-bold text-amber-700">{plan.summary.skip}</p></Card>
          </div>

          {plan.categories.length > 0 && (
            <Card>
              <h2 className="border-b border-[#D9E5DD] px-5 py-3 font-semibold text-[#17241C]">Categories</h2>
              <ul className="divide-y divide-[#EEF2EF]">
                {plan.categories.map((category) => (
                  <li key={category.slug} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
                    <span className="font-medium text-[#17241C]">{category.name}</span>
                    <span className={category.action === 'missing' ? 'text-red-700' : 'text-[#64756A]'}>
                      {CATEGORY_TEXT[category.action]}
                      {category.fieldCount > 0 && category.action !== 'exists' ? ` (${category.fieldCount} detail fields)` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card className="overflow-x-auto">
            <h2 className="border-b border-[#D9E5DD] px-5 py-3 font-semibold text-[#17241C]">Products in the catalogue file</h2>
            {plan.products.length === 0 ? (
              <Empty>The catalogue file has no products yet.</Empty>
            ) : (
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-[#F5F8F6] text-xs uppercase tracking-wide text-[#64756A]">
                  <tr>
                    <th className="px-5 py-2.5">Product</th>
                    <th className="px-3 py-2.5">SKU</th>
                    <th className="px-3 py-2.5">Price</th>
                    <th className="px-3 py-2.5">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2EF]">
                  {plan.products.map((product, index) => (
                    <tr key={`${product.sku}-${index}`}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-[#17241C]">{product.name || '(no name)'}</p>
                        <p className="text-xs text-[#64756A]">{product.category}</p>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs">{product.sku}</td>
                      <td className="px-3 py-3">{product.price ? formatUGX(product.price) : '—'}</td>
                      <td className="px-3 py-3">
                        {PRODUCT_BADGE[product.action]}
                        {product.reason && product.action === 'skip' && (
                          <p className="mt-1 text-xs text-amber-800">{product.reason}</p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
          {changes === 0 && plan.products.length > 0 && (
            <p className="text-sm text-[#64756A]">Nothing new to import right now.</p>
          )}
        </>
      ) : null}
    </div>
  )
}
