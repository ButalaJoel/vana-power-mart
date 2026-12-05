
import { Link } from 'react-router-dom'
import type { StoreProduct as Product } from '../../types/catalog'
import { ProductCard } from './ProductCard'

interface ProductGridProps {
  products: Product[]
  title: string
}

export function ProductGrid({ products, title }: ProductGridProps) {
  return (
    <section aria-labelledby="product-grid-title" className="overflow-hidden rounded-lg bg-white">
      <div className="flex items-center justify-between border-b border-[var(--vana-border)] px-4 py-3">
        <h2 id="product-grid-title" className="text-base font-bold text-[var(--vana-text)] sm:text-lg">
          {title}
        </h2>
        <Link
          to="/products"
          className="text-xs font-semibold uppercase tracking-wide text-[var(--vana-green)] hover:underline"
        >
          See all
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-1 p-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  )
}

// Grey placeholder cards shown while products load.
export function ProductGridSkeleton({ count = 10 }: { count?: number }) {
  return (
    <section className="rounded-lg bg-white p-4" aria-busy="true" aria-label="Loading products">
      <div>
        <div className="mb-6 h-8 w-56 animate-pulse rounded bg-[#eef2ef]" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: count }).map((_, index) => (
            <div key={index} className="animate-pulse overflow-hidden rounded-xl border border-[#e1e7e2]">
              <div className="aspect-square bg-[#f0f3f1]" />
              <div className="space-y-2 p-3">
                <div className="h-3 w-4/5 rounded bg-[#eef2ef]" />
                <div className="h-3 w-1/2 rounded bg-[#eef2ef]" />
                <div className="h-8 rounded-full bg-[#eef2ef]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
