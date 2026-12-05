import { CategoryRails } from '../components/store/CategoryRails'
import { CategorySection } from '../components/store/CategorySection'
import { FlashSales } from '../components/store/FlashSales'
import { HowWeWork } from '../components/store/HowWeWork'
import { MarketplaceHero } from '../components/store/MarketplaceHero'
import { ProductGrid, ProductGridSkeleton } from '../components/store/ProductGrid'
import { useProducts } from '../context/ProductContext'
import { usePageTitle } from '../hooks/usePageTitle'

export function HomePage() {
  usePageTitle('Home')

  const { products, loading, waking, error } = useProducts()
  const featuredProducts = products.filter((product) => product.featured)

  return (
    <div className="bg-[#eef2ef]">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-3 px-2 py-3 sm:px-4 lg:gap-4 lg:py-4">
        <MarketplaceHero />
        <HowWeWork />
        <FlashSales />
        <CategorySection />

        {loading ? (
          <>
            {waking && (
              <p className="rounded-lg bg-white px-4 py-3 text-center text-sm text-[#718078]" role="status">
                Getting the latest products ready, this can take up to a minute…
              </p>
            )}
            <ProductGridSkeleton />
          </>
        ) : error ? (
          <p className="rounded-lg bg-white py-10 text-center text-red-600">
            We couldn't load products right now. Please check your connection and refresh the page.
          </p>
        ) : (
          <>
            <ProductGrid
              // Fall back to the newest products when none are marked featured.
              products={featuredProducts.length > 0 ? featuredProducts.slice(0, 12) : products.slice(0, 12)}
              title="Top picks for you"
            />
            <CategoryRails />
          </>
        )}
      </div>
    </div>
  )
}
