import type { Metadata } from "next"
import Link from "next/link"
import { GuideNext, GuideSection, GuideShell } from "@/components/guide-shell"
import { Glyph } from "@/components/pixel"
import { RETAILER_NAMES } from "@/lib/order/types"
import { chipPath } from "@/lib/prices/catalog"
import { longDate, money, MAX_MOVE, type Mover, type PriceReport } from "@/lib/reports/price-report"
import data from "@/data/reports/2026-12.json"

// Frozen snapshot: every number comes from data/reports/2026-12.json, which is never regenerated after publishing.
const report = data as unknown as PriceReport

const site = "https://www.ggpc.app"
const path = "/reports/uae-pc-prices-december-2026"
const url = `${site}${path}`
const headline = "UAE PC part prices, December 2026 report"
const description = `A dated snapshot of UAE graphics card and processor prices on ${longDate(report.date)}: price gaps between stores, which store was cheapest and what moved.`

export const metadata: Metadata = {
  title: `${headline} | GG PC`,
  description,
  alternates: { canonical: path },
}

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Article",
      "@id": `${url}#article`,
      headline,
      description,
      datePublished: report.date,
      inLanguage: "en-AE",
      author: { "@id": `${site}/#organization` },
      publisher: { "@id": `${site}/#organization` },
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${url}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: site },
        { "@type": "ListItem", position: 2, name: "UAE prices", item: `${site}/price` },
        { "@type": "ListItem", position: 3, name: headline, item: url },
      ],
    },
  ],
}

// Table figures never break between "AED" and the number on narrow screens.
const cell = (n: number) => money(n).replace(" ", "\u00a0")

function MoverTable({ rows, caption, word }: { rows: Mover[]; caption: string; word: "Down" | "Up" }) {
  return (
    <div className="price-offers frame">
      <table>
        <caption className="sr-only">{caption}</caption>
        <thead><tr><th scope="col">Listing</th><th scope="col">Before</th><th scope="col">Latest</th><th scope="col">Change</th></tr></thead>
        <tbody>
          {rows.map(m => (
            <tr key={`${m.slug}:${m.store}:${m.name}`}>
              <td className="price-offer-name"><Link href={chipPath(m.slug)}>{m.chip}</Link> at {RETAILER_NAMES[m.store]}<span className="price-offer-meta">{m.name}</span></td>
              <td>{cell(m.from)}<span className="price-offer-meta">{longDate(m.fromDate)}</span></td>
              <td className="price-offer-price">{cell(m.to)}<span className="price-offer-meta">{longDate(m.checkedDate)}</span></td>
              <td>{word} {cell(Math.abs(m.change))}<span className="price-offer-meta">{Math.round(Math.abs(m.changePct))}%</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function UaePriceReport() {
  const { coverage, cheapest, gaps, movers } = report
  const hasMovers = movers.drops.length > 0 || movers.rises.length > 0
  return (
    <GuideShell
      crumbs={[{ label: "Home", href: "/" }, { label: "UAE prices", href: "/price" }, { label: headline }]}
      title={headline}
      sprite="gpu"
      meta={<>By GG PC <span aria-hidden="true">/</span> Published <time dateTime={report.date}>{longDate(report.date)}</time></>}
      lede={<p className="guide-lede">A fixed snapshot of graphics card and processor prices at Amazon.ae, noon, Microless, Gear-Up and GCC Gamers. The numbers on this page do not change, so you can quote them with the date. For today&apos;s prices, see the <Link href="/price">live UAE price pages</Link>.</p>}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <GuideSection id="findings" marker="1" title="Key findings">
        <ul className="guide-bullets">
          {report.findings.map(f => <li key={f}>{f}</li>)}
        </ul>
      </GuideSection>

      <GuideSection id="cheapest-store" marker="2" title="Which store was cheapest most often?">
        <p>This counts the {cheapest.all.chips} chips in stock at two or more stores on {longDate(report.date)}: {cheapest.GPU.chips} graphics chips and {cheapest.CPU.chips} processors. A tie counts for every tied store, so shares can add up to more than 100%.</p>
        <div className="price-offers frame">
          <table>
            <caption className="sr-only">How often each store had the lowest in-stock price</caption>
            <thead><tr><th scope="col">Store</th><th scope="col">All chips</th><th scope="col">Graphics</th><th scope="col">Processors</th></tr></thead>
            <tbody>
              {cheapest.all.stores.map(({ store, count, pct }) => {
                const gpu = cheapest.GPU.stores.find(s => s.store === store)!
                const cpu = cheapest.CPU.stores.find(s => s.store === store)!
                return (
                  <tr key={store}>
                    <td className="price-offer-name">{RETAILER_NAMES[store]}</td>
                    <td className="price-offer-price">{count} ({pct}%)<span className="price-offer-meta">all chips</span></td>
                    <td>{gpu.count} ({gpu.pct}%)<span className="price-offer-meta">graphics</span></td>
                    <td>{cpu.count} ({cpu.pct}%)<span className="price-offer-meta">processors</span></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </GuideSection>

      <GuideSection id="store-gaps" marker="3" title="How far apart are UAE stores?">
        <p>Across {gaps.chips} chips sold by two or more stores, the median gap between the cheapest and priciest store was {money(gaps.medianAed)}, or {Math.round(gaps.medianPct)}% of the cheaper price.</p>
        <p>These are the {gaps.top.length} biggest gaps in AED. Each side is the cheapest card or version of that chip at that store, so the models can differ in cooler, size, warranty or boxing. Check the exact model before you buy.</p>
        <div className="price-offers frame">
          <table>
            <caption className="sr-only">Biggest price gaps between stores, by chip</caption>
            <thead><tr><th scope="col">Chip</th><th scope="col">Cheapest store</th><th scope="col">Priciest store</th><th scope="col">Gap</th></tr></thead>
            <tbody>
              {gaps.top.map(g => (
                <tr key={g.slug}>
                  <td className="price-offer-name"><Link href={chipPath(g.slug)}>{g.chip}</Link><span className="price-offer-meta">in stock at {g.stores} stores</span></td>
                  <td>{cell(g.low.price)}<span className="price-offer-meta">{RETAILER_NAMES[g.low.store]}</span></td>
                  <td>{cell(g.high.price)}<span className="price-offer-meta">{RETAILER_NAMES[g.high.store]}</span></td>
                  <td className="price-offer-price">{cell(g.gap)}<span className="price-offer-meta">{Math.round(g.gapPct)}% more</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GuideSection>

      {hasMovers ? (
        <GuideSection id="movers" marker="4" title="What dropped and what rose">
          <p>Each row is one listing at one store, in stock both times: the first price we recorded for it, at least 14 days before this report, against its latest price. The start dates differ and are shown on each row.</p>
          {movers.drops.length ? (<><h3>Biggest drops</h3><MoverTable rows={movers.drops} caption="Biggest like-for-like price drops" word="Down" /></>) : null}
          {movers.rises.length ? (<><h3>Biggest rises</h3><MoverTable rows={movers.rises} caption="Biggest like-for-like price rises" word="Up" /></>) : null}
          <p className="price-note">We compared {movers.compared} listings and {movers.changed} had changed. We left out {movers.leftOut} of those because the price moved more than {MAX_MOVE * 100}%, started far from the usual price for that chip, or the listing showed two different prices in a single check. Each of these is more often a different seller or a bad listing than a real change.</p>
        </GuideSection>
      ) : null}

      <GuideSection id="method" marker="?" title="How we measured this">
        <ul className="guide-bullets">
          <li>Stores: Amazon.ae, noon, Microless, Gear-Up and GCC Gamers. This is not every seller in the UAE.</li>
          <li>Snapshot date: {longDate(report.date)}, Dubai time. It covers {coverage.listings} in-stock listings for {coverage.chips} graphics and processor chips.</li>
          <li>A listing counts if we checked it in the 7 days before the snapshot. The checks used here run from {longDate(coverage.checkedFrom)} to {longDate(coverage.checkedTo)}, and not every store was checked on the same day.</li>
          <li>A price under half or over double the median in-stock price for its chip is left out as a likely bad listing.</li>
          <li>Prices are the store prices we read, in AED. Delivery fees and discount codes are not included.</li>
          <li>Price history starts on {longDate(coverage.firstHistoryDate)}, so it covers about one month. It is not recorded every day for every listing, and it says nothing about what prices will do next.</li>
          <li>One chip name can cover several cards or boxed versions. Listings we could not match to a chip are not counted.</li>
        </ul>
        <div className="price-offers frame">
          <table>
            <caption className="sr-only">Listings counted per store and the date each was last checked</caption>
            <thead><tr><th scope="col">Store</th><th scope="col">Listings counted</th><th scope="col">Latest check</th></tr></thead>
            <tbody>
              {coverage.byStore.map(s => (
                <tr key={s.store}>
                  <td className="price-offer-name">{RETAILER_NAMES[s.store]}</td>
                  <td>{s.listings} listings</td>
                  <td>{s.latestCheck ? longDate(s.latestCheck) : "None"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p><Link className="text-link" href="/price">Live UAE GPU and CPU prices<Glyph name="arrowRight" size={16} /></Link></p>
      </GuideSection>

      <GuideNext title="Ready to pick parts?">
        <p>Check today&apos;s prices before you buy, then see that the parts fit in the builder.</p>
      </GuideNext>
    </GuideShell>
  )
}
