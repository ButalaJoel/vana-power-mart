import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCategories } from '../../context/CategoryContext'
import { useProducts } from '../../context/ProductContext'
import { ProductCard } from './ProductCard'

// One horizontal row of products per category, marketplace style.
export function CategoryRails() {
  const { categories } = useCategories()
  const { products } = useProducts()

  const rails = categories
    .filter((category) => !category.parentId)
    .map((category) => ({
      category,
      items: products.filter((product) => product.categoryId === category.id).slice(0, 12),
    }))
    .filter((rail) => rail.items.length > 0)

  return (
    <>
      {rails.map(({ category, items }) => (
        <section key={category.id} aria-labelledby={`rail-${category.slug}`} className="overflow-hidden rounded-lg bg-white">
          <div className="flex items-center justify-between bg-[var(--vana-green)] px-4 py-2.5 text-white">
            <h2 id={`rail-${category.slug}`} className="text-base font-semibold sm:text-lg">
              {category.name}
            </h2>
            <Link
              to={`/categories/${category.slug}`}
              className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide hover:underline"
            >
              See all <ChevronRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <ul className="flex snap-x gap-1 overflow-x-auto p-2 [scrollbar-width:thin]">
            {items.map((product) => (
              <li key={product.id} className="w-40 shrink-0 snap-start sm:w-48">
                <ProductCard product={product} compact />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
