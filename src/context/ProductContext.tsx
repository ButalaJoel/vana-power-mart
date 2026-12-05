import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'

import type { StoreProduct } from '../types/catalog'
import { fetchProducts } from '../services/productService'

interface ProductContextValue {
  products: StoreProduct[]
  loading: boolean
  // True while the first load is still being retried: the free API server
  // sleeps when idle and takes up to a minute to wake up.
  waking: boolean
  error: string | null
  refreshProducts: () => Promise<void>
  // Find a product by database id or slug.
  findProduct: (idOrSlug: string | undefined) => StoreProduct | undefined
}

const ProductContext = createContext<ProductContextValue | undefined>(undefined)

export function ProductProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<StoreProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [waking, setWaking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refreshProducts = useCallback(async () => {
    try {
      setError(null)
      setProducts(await fetchProducts())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load products.')
    } finally {
      setLoading(false)
    }
  }, [])

  // First load: if the server is asleep, keep retrying quietly for up to
  // 90 seconds (showing the loading state) before showing an error.
  useEffect(() => {
    let cancelled = false
    const startedAt = Date.now()

    async function firstLoad() {
      while (!cancelled) {
        try {
          const items = await fetchProducts()
          if (cancelled) return
          setProducts(items)
          setError(null)
          break
        } catch (err) {
          if (cancelled) return
          if (Date.now() - startedAt > 90_000) {
            setError(err instanceof Error ? err.message : 'Unable to load products.')
            break
          }
          setWaking(true)
          await new Promise((resolve) => window.setTimeout(resolve, 3000))
        }
      }
      if (!cancelled) {
        setWaking(false)
        setLoading(false)
      }
    }

    void firstLoad()
    return () => {
      cancelled = true
    }
  }, [])

  // If loading failed (server restarting, weak mobile data), try again every
  // 5 seconds and when the customer comes back to the tab.
  useEffect(() => {
    if (!error) return
    const timer = window.setInterval(() => void refreshProducts(), 5000)
    const onFocus = () => void refreshProducts()
    window.addEventListener('focus', onFocus)
    window.addEventListener('online', onFocus)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('online', onFocus)
    }
  }, [error, refreshProducts])

  const findProduct = useCallback(
    (idOrSlug: string | undefined) =>
      idOrSlug
        ? products.find((item) => item.id === idOrSlug || item.slug === idOrSlug)
        : undefined,
    [products],
  )

  return (
    <ProductContext.Provider
      value={{ products, loading, waking, error, refreshProducts, findProduct }}
    >
      {children}
    </ProductContext.Provider>
  )
}

export function useProducts() {
  const context = useContext(ProductContext)

  if (!context) {
    throw new Error('useProducts must be used inside ProductProvider.')
  }

  return context
}
