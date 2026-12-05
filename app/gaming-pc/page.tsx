import type { Metadata } from "next"
import Link from "next/link"
import { GuideSection, GuideShell } from "@/components/guide-shell"
import { Glyph } from "@/components/pixel"
import { BUDGET_PAGES, budgetPath, fetchBudgetLoadouts } from "@/lib/gaming-pc/budgets"
import { formatAed } from "@/lib/order/format"
import { allInFils, type Loadout } from "@/lib/order/loadouts"

export const dynamic = "force-dynamic"
const aedWhole = (n: number) => `AED ${n.toLocaleString("en-US")}`

export const metadata: Metadata = {
  title: "Gaming PC by budget in the UAE: live builds from AED 4,500 | GG PC",
  description: "Complete, compatibility-checked gaming PC builds for every budget from AED 4,500 to AED 15,000, picked from live prices at five UAE stores. Updated hourly.",
  alternates: { canonical: "/gaming-pc" },
}

export default async function BudgetHub() {
  const data = await fetchBudgetLoadouts(BUDGET_PAGES)
  const now = Date.now()
  const updated = new Date(now).toLocaleString("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dubai" })
  return (
    <GuideShell
      crumbs={[{ label: "Home", href: "/" }, { label: "Gaming PC by budget" }]}
      title="Gaming PC by budget in the UAE"
      sprite="rig"
      meta={<>Live from UAE stores <span aria-hidden="true">/</span> Updated <time dateTime={new Date(now).toISOString()}>{updated}</time> Dubai time</>}
      lede={<p className="guide-lede">Pick a budget and see the best complete gaming PC it buys today. Each build uses real UAE store prices, is checked for compatibility and shows the all-in price with GG PC building it.</p>}
    >
      <GuideSection id="budgets" marker="1" title="Today's builds">
        <ul className="price-store-list">
          {BUDGET_PAGES.map((budget, i) => {
            const r = data?.loadouts[i]
            const l = r && !("error" in r) ? (r as Loadout) : null
            return (
              <li key={budget}>
                <Link className="text-link" href={budgetPath(budget)}>{aedWhole(budget)}<Glyph name="arrowRight" size={16} /></Link>
                <strong>{l ? `${l.gpu} + ${l.cpu}, ${formatAed(allInFils(l.partsTotal).totalFils)}` : "See today's pick"}</strong>
              </li>
            )
          })}
        </ul>
        <p>Have a different budget? The <Link className="text-link" href="/builder">builder</Link> takes any amount.</p>
      </GuideSection>
    </GuideShell>
  )
}
