import { ChevronRight, Headphones, ShieldCheck, Truck } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useCategories } from '../../context/CategoryContext'
import { useStore } from '../../context/StoreContext'
import { HeroSlider } from './HeroSlider'

// Marketplace-style top of the home page: category menu, banner slider and
// quick promises side by side on large screens; the slider alone on phones
// (the category bar above already lists categories there).
export function MarketplaceHero() {
  const { categories, loading } = useCategories()
  const { config } = useStore()
  const topLevel = categories.filter((category) => !category.parentId)

  return (
    <div className="grid gap-3 lg:grid-cols-[220px_minmax(0,1fr)_220px]">
      <nav aria-label="Categories" className="hidden rounded-lg bg-white py-2 lg:block">
        <ul>
          {loading &&
            Array.from({ length: 6 }).map((_, index) => (
              <li key={index} aria-hidden="true" className="mx-4 my-3 h-4 animate-pulse rounded bg-[#eef2ef]" />
            ))}
          {topLevel.map((category) => (
            <li key={category.id}>
              <Link
                to={`/categories/${category.slug}`}
                className="flex items-center justify-between px-4 py-2 text-[13px] text-[var(--vana-text)] transition-colors hover:bg-[#f0f6f2] hover:text-[var(--vana-green)]"
              >
                {category.name}
                <ChevronRight size={14} className="text-[var(--vana-muted)]" aria-hidden="true" />
              </Link>
            </li>
          ))}
          <li>
            <Link
              to="/products"
              className="mt-1 block px-4 py-2 text-[13px] font-semibold text-[var(--vana-green)] hover:underline"
            >
              See all products
            </Link>
          </li>
        </ul>
      </nav>

      <div className="overflow-hidden rounded-lg">
        <HeroSlider compact />
      </div>

      <aside className="hidden flex-col gap-3 lg:flex" aria-label="Why shop with us">
        <div className="flex flex-1 flex-col justify-center gap-4 rounded-lg bg-white p-4">
          <PromiseItem icon={<Truck size={18} />} title="Delivery across Uganda" text="Or collect from our store." />
          <PromiseItem icon={<ShieldCheck size={18} />} title="Pay on delivery" text="Check your item, then pay." />
          <PromiseItem
            icon={<Headphones size={18} />}
            title="We call to confirm"
            text={config?.storePhone ? `Questions? ${config.storePhone}` : 'Every order is confirmed by phone.'}
          />
        </div>
        <Link
          to="/track"
          className="flex items-center justify-between rounded-lg bg-[var(--vana-green)] p-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--vana-green-dark)]"
        >
          Track your order
          <ChevronRight size={16} aria-hidden="true" />
        </Link>
      </aside>
    </div>
  )
}

function PromiseItem({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="flex gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e7f1eb] text-[var(--vana-green)]">
        {icon}
      </span>
      <div>
        <p className="text-[13px] font-semibold text-[var(--vana-text)]">{title}</p>
        <p className="text-xs text-[var(--vana-muted)]">{text}</p>
      </div>
    </div>
  )
}
