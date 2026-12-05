import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { GuideSection, GuideShell } from "@/components/guide-shell"
import { InstallButton } from "@/components/install-button"
import { Glyph } from "@/components/pixel"
import { storeLinkAttrs } from "@/lib/analytics/store-click"
import { BUDGET_PAGES, budgetFromParam, budgetPath, fetchBudgetLoadouts, neighbours } from "@/lib/gaming-pc/budgets"
import { cleanTitle, formatAed, seenAgo } from "@/lib/order/format"
import { allInFils, loadoutAgeSeconds, loadoutCode, nothingFitsNotice, type Loadout } from "@/lib/order/loadouts"
import { RETAILER_NAMES, SLOT_LABELS } from "@/lib/order/types"

const site = "https://www.ggpc.app"
const aedWhole = (n: number) => `AED ${n.toLocaleString("en-US")}`

// Rendered per request: the loadouts API owns its 10-minute cache and lib/order/loadouts.ts
// deliberately avoids Next caching, so these pages never serve an old build.
export const dynamic = "force-dynamic"

async function load(param: string) {
  const budget = budgetFromParam(param)
  if (!budget) return null
  const data = await fetchBudgetLoadouts([budget])
  return { budget, data, result: data?.loadouts[0] ?? null }
}

export async function generateMetadata({ params }: { params: Promise<{ budget: string }> }): Promise<Metadata> {
  const { budget: param } = await params
  const budget = budgetFromParam(param)
  if (!budget) return { title: "Budget not found | GG PC", robots: { index: false, follow: true } }
  return {
    title: `Best gaming PC for ${aedWhole(budget)} in the UAE today | GG PC`,
    description: `A complete, compatibility-checked gaming PC for ${aedWhole(budget)} all-in, picked from live prices at Amazon.ae, noon, Microless, Gear-Up and GCC Gamers. Updated hourly.`,
    alternates: { canonical: budgetPath(budget) },
  }
}

export default async function BudgetPcPage({ params }: { params: Promise<{ budget: string }> }) {
  const { budget: param } = await params
  const found = await load(param)
  if (!found) notFound()
  const { budget, data, result } = found
  const now = Date.now()
  const updated = new Date(now).toLocaleString("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dubai" })
  const { lower, higher } = neighbours(budget)
  const loadout = result && !("error" in result) ? (result as Loadout) : null
  const nothing = result && "error" in result ? nothingFitsNotice(result.minBudget) : null
  const fees = loadout ? allInFils(loadout.partsTotal) : null
  const url = `${site}${budgetPath(budget)}`
  const title = `Gaming PC for ${aedWhole(budget)} in UAE`

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: site },
      { "@type": "ListItem", position: 2, name: "Gaming PC by budget", item: `${site}/gaming-pc` },
      { "@type": "ListItem", position: 3, name: title, item: url },
    ],
  }

  return (
    <GuideShell
      crumbs={[{ label: "Home", href: "/" }, { label: "Gaming PC by budget", href: "/gaming-pc" }, { label: aedWhole(budget) }]}
      title={title}
      sprite="rig"
      meta={<>Live from UAE stores <span aria-hidden="true">/</span> Updated <time dateTime={new Date(now).toISOString()}>{updated}</time> Dubai time</>}
      lede={loadout
        ? <p className="guide-lede">For <strong>{aedWhole(budget)}</strong> all-in, today&apos;s best pick pairs the <strong>{loadout.gpu}</strong> with the <strong>{loadout.cpu}</strong>. Every part is a real listing at a UAE store, checked to work together, and the total includes having GG PC build it.</p>
        : <p className="guide-lede">We pick a complete gaming PC for {aedWhole(budget)} all-in from live UAE store prices.</p>}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {loadout && fees && data ? (
        <>
          <section className="price-hero frame" aria-label="Today's build">
            <div className="price-hero-main">
              <span className="guide-tag">All-in today</span>
              <p className="price-hero-amount">{formatAed(fees.totalFils)}</p>
              <p className="price-hero-where">{loadout.gpu} + {loadout.cpu}, built and tested</p>
            </div>
            <div className="price-hero-actions">
              <Link className="btn btn-primary" href={`/build/${loadoutCode(`AED ${budget} gaming PC`, loadout)}`}>Get this build<Glyph name="arrowRight" size={16} /></Link>
              <Link className="btn btn-ghost" href="/builder">Change parts in the builder<Glyph name="arrowRight" size={16} /></Link>
            </div>
          </section>

          <GuideSection id="parts" marker="1" title="The parts">
            <div className="price-offers frame">
              <table>
                <caption className="sr-only">Parts in this build</caption>
                <thead><tr><th scope="col">Part</th><th scope="col">Pick</th><th scope="col">Store</th><th scope="col">Price</th><th scope="col">Seen</th><th scope="col"><span className="sr-only">Link</span></th></tr></thead>
                <tbody>
                  {loadout.parts.map(p => (
                    <tr key={p.slot}>
                      <th scope="row">{SLOT_LABELS[p.slot]}</th>
                      <td>{cleanTitle(p.name || p.title)}</td>
                      <td>{RETAILER_NAMES[p.retailer]}</td>
                      <td>{formatAed(Math.round(p.price * 100))}</td>
                      <td>{seenAgo(loadoutAgeSeconds(p.ageSeconds, data.generatedAt, now))}</td>
                      <td><a className="text-link" {...storeLinkAttrs(p.retailer)} href={p.url} target="_blank" rel="nofollow noopener noreferrer" aria-label={`View ${cleanTitle(p.name || p.title)} at ${RETAILER_NAMES[p.retailer]}`}>View<Glyph name="arrowUpRight" size={16} /></a></td>
                    </tr>
                  ))}
                  {!loadout.parts.some(p => p.slot === "CPU_COOLER") ? <tr><th scope="row">CPU cooler</th><td colSpan={5}>Uses the cooler that comes in the CPU box</td></tr> : null}
                </tbody>
              </table>
            </div>
            {loadout.notes.length ? <ul>{loadout.notes.map(n => <li key={n}>{n}</li>)}</ul> : null}
            <p className="price-note">Prices come from the stores, include 5% VAT and can change. Each part shows when we last saw its price. These links carry no affiliate tags.</p>
          </GuideSection>

          <GuideSection id="cost" marker="2" title="What the total covers">
            <ul className="price-store-list">
              <li><span>Parts at store prices</span><strong>{formatAed(fees.partsFils)}</strong></li>
              <li><span>Sourcing fee</span><strong>{formatAed(fees.sourcingFils)}</strong></li>
              <li><span>Build fee</span><strong>{formatAed(fees.buildFils)}</strong></li>
              <li><span>Buyer protection</span><strong>{formatAed(fees.protectionFils)}</strong></li>
            </ul>
            <p>Want to build it yourself? Use the store links above and pay only the parts. Prefer us to build it? We buy the parts, assemble, stress test and cover the labour for two years. See the <Link className="text-link" href="/warranty">warranty</Link> and <Link className="text-link" href="/qa-checklist">QA checklist</Link>.</p>
          </GuideSection>
        </>
      ) : (
        <section className="guide-next frame" aria-label="No build today">
          <h2>No complete build today</h2>
          <p>{nothing ? nothing.text : "Live prices are not available right now. Try again soon, or pick parts yourself in the builder."}</p>
          <div className="guide-next-actions">
            <Link className="btn btn-primary" href="/builder">Open the builder<Glyph name="arrowRight" size={16} /></Link>
          </div>
        </section>
      )}

      <GuideSection id="more" marker="+" title="Other budgets">
        <ul className="price-store-list">
          {lower ? <li><Link className="text-link" href={budgetPath(lower)}>Gaming PC for {aedWhole(lower)}</Link></li> : null}
          {higher ? <li><Link className="text-link" href={budgetPath(higher)}>Gaming PC for {aedWhole(higher)}</Link></li> : null}
          <li><Link className="text-link" href="/gaming-pc">Every budget from {aedWhole(BUDGET_PAGES[0])}</Link></li>
        </ul>
      </GuideSection>

      <section className="guide-next frame" aria-labelledby="ext-title">
        <h2 id="ext-title">Compare while you shop</h2>
        <p>The GG PC Chrome extension shows the cheapest UAE store for the part you are looking at and checks it fits your build.</p>
        <div className="guide-next-actions"><InstallButton /></div>
      </section>
    </GuideShell>
  )
}
