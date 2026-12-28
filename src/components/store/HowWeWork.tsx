import { ClipboardCheck, PackageCheck, ShoppingBag, Truck, Wallet } from 'lucide-react'
import { useStore } from '../../context/StoreContext'

// How an order moves through the shop, shown to customers so they know what
// happens after they click "Place order".
export function HowWeWork() {
  const { config } = useStore()
  const returnDays = config?.returnWindowDays ?? 7

  const steps = [
    { icon: ShoppingBag, title: 'Order online', text: 'Add to cart and check out in minutes. No payment needed upfront.' },
    { icon: ClipboardCheck, title: 'We confirm', text: 'We check availability with our supplier and call or SMS you to confirm.' },
    { icon: Truck, title: 'Delivery or collection', text: 'We deliver across Uganda, or you collect from our store.' },
    {
      icon: Wallet,
      title: 'Pay your way',
      text: config?.mobileMoneyEnabled ? 'Pay on delivery or with mobile money.' : 'Pay cash on delivery or by bank transfer.',
    },
    { icon: PackageCheck, title: `${returnDays}-day returns`, text: `Something wrong? Request a return within ${returnDays} days of delivery.` },
  ]

  return (
    <section aria-labelledby="how-we-work" className="rounded-lg bg-white p-4 sm:p-5">
      <h2 id="how-we-work" className="mb-4 text-base font-bold text-[var(--vana-text)] sm:text-lg">
        How ordering works
      </h2>
      <ol className="relative flex snap-x gap-3 overflow-x-auto pb-1 [scrollbar-width:none] lg:grid lg:grid-cols-5 lg:overflow-visible">
        {steps.map(({ icon: Icon, title, text }, index) => (
          <li key={title} className="flex w-64 shrink-0 snap-start gap-3 rounded-md border border-[var(--vana-border)] p-3 lg:w-auto">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e7f1eb] text-[var(--vana-green)]">
              <Icon size={18} aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[var(--vana-text)]">
                <span className="sr-only">Step {index + 1}: </span>
                {title}
              </p>
              <p className="mt-0.5 text-xs leading-5 text-[var(--vana-muted)]">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
