import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../../context/CartContext'
import { FALLBACK_IMAGE, showFallbackImage } from '../../lib/images'
import type { StoreProduct } from '../../types/catalog'

// Marketplace product card, shared by the featured grid and category rows.
// Availability follows how the shop works: items in stock ship right away;
// anything else can still be ordered, and the team confirms it with the
// supplier before delivery.
export function ProductCard({ product, compact = false }: { product: StoreProduct; compact?: boolean }) {
  const { addItem } = useCart()
  const [added, setAdded] = useState(false)

  const discount =
    product.oldPrice && product.oldPrice > product.price
      ? Math.round((1 - product.price / product.oldPrice) * 100)
      : 0

  function handleAdd() {
    addItem(product.id, 1)
    setAdded(true)
    window.setTimeout(() => setAdded(false), 1800)
  }

  return (
    <article className="group flex h-full flex-col rounded-lg bg-white p-2 transition-shadow duration-200 hover:shadow-[0_4px_16px_rgba(7,56,32,0.14)]">
      <Link
        to={`/products/${product.slug}`}
        className={`relative flex items-center justify-center overflow-hidden rounded-md bg-[#f4f7f5] ${compact ? 'h-36' : 'h-44 sm:h-48'}`}
      >
        <img
          src={product.images[0] || FALLBACK_IMAGE}
          alt={product.name}
          loading="lazy"
          onError={showFallbackImage}
          className="h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-105"
        />
        {discount > 0 && (
          <span className="absolute right-1.5 top-1.5 rounded bg-[#fde8d7] px-1.5 py-0.5 text-[11px] font-bold text-[#c2410c]">
            -{discount}%
          </span>
        )}
        {product.onSale && (
          <span className="absolute left-1.5 top-1.5 rounded bg-[#c2410c] px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
            Flash sale
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col px-1 pt-2">
        <h3 className="line-clamp-2 min-h-10 text-[13px] leading-5 text-[#10231b]">
          <Link to={`/products/${product.slug}`} className="hover:text-[var(--vana-green)]">
            {product.name}
          </Link>
        </h3>

        <p className="mt-1 text-[15px] font-bold text-[#10231b]">
          UGX {product.price.toLocaleString('en-UG')}
        </p>
        {product.oldPrice && product.oldPrice > product.price ? (
          <p className="text-xs text-gray-400 line-through">
            UGX {product.oldPrice.toLocaleString('en-UG')}
          </p>
        ) : (
          <p className="text-xs text-transparent" aria-hidden="true">.</p>
        )}

        {product.rating && (
          <p className="mt-0.5 text-[11px] text-[#718078]">
            <span className="text-[#f59e0b]">★</span> {product.rating.average.toFixed(1)} ({product.rating.count})
          </p>
        )}

        <p
          className={`mt-1.5 text-[11px] font-medium ${product.stock > 0 ? 'text-[var(--vana-green)]' : 'text-[#9a6700]'}`}
          title={product.stock > 0 ? undefined : 'We confirm availability with our supplier, then call you before delivery.'}
        >
          {product.stock > 0 ? 'In stock · ready to deliver' : 'Available to order · we confirm stock'}
        </p>

        <div className={`mt-auto ${compact ? 'pt-2' : 'pt-3'}`}>
        <button
          type="button"
          onClick={handleAdd}
          className={`w-full rounded-md px-3 py-2 text-xs font-semibold uppercase tracking-wide transition-all duration-200 ${
            added
              ? 'bg-[var(--vana-green-dark)] text-white'
              : 'border border-[var(--vana-green)] text-[var(--vana-green)] hover:bg-[var(--vana-green)] hover:text-white'
          }`}
        >
          {added ? 'Added ✓' : 'Add to cart'}
        </button>
        </div>
      </div>
    </article>
  )
}
