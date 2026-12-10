import type { Metadata } from "next"
import Link from "next/link"
import { GuideSection, GuideShell } from "@/components/guide-shell"
import { ChipList } from "@/components/price-page"
import { RETAILER_NAMES } from "@/lib/order/types"
import { fetchAllChips, storeLeaderboard, summarize, type ChipSummary, type StoreLeaderboard } from "@/lib/prices/catalog"

const site = "https://www.ggpc.app"
export const revalidate = 3600

export const metadata: Metadata = {
  title: "GPU and CPU prices in UAE today | GG PC",
  description: "Live prices for every graphics card and processor we track at Amazon.ae, noon, Microless, Gear-Up and GCC Gamers, with price history. Updated hourly, in AED.",
  alternates: { canonical: "/price" },
}

const dubaiTime = (at: Date) =>
  at.toLocaleString("en-US", { timeZone: "Asia/Dubai", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })

// Plain answer to "which store has the cheapest PC parts", counted from the same live chips listed below.
function StoreLeaders({ board, at }: { board: StoreLeaderboard; at: Date }) {
  if (!board.total) return null
  const top = board.rows[0]
  const tied = board.rows.filter(r => r.count === top.count).map(r => RETAILER_NAMES[r.retailer])
  const what = board.total === 1 ? "graphics card or processor" : "graphics cards and processors"
  const who = tied.length === 1 ? `${tied[0]} had` : `${tied.slice(0, -1).join(", ")} and ${tied[tied.length - 1]} each had`
  return (
    <GuideSection id="cheapest-store" marker="1" title="Which UAE store is cheapest right now">
      <p className="guide-lede">
        Across the {board.total} {what} we track, {who} the cheapest in-stock price on {top.count} of them ({top.percent}%) as of <time dateTime={at.toISOString()}>{dubaiTime(at)}</time> Dubai time.
      </p>
      <table className="guide-table">
        <caption className="sr-only">Number of tracked chips where each UAE store has the cheapest in-stock price</caption>
        <thead><tr><th scope="col">Store</th><th scope="col">Cheapest on</th><th scope="col">Share</th></tr></thead>
        <tbody>
          {board.rows.map(r => (
            <tr key={r.retailer}>
              <th scope="row">{RETAILER_NAMES[r.retailer]}</th>
              <td>{r.count} of {board.total} chips</td>
              <td>{r.percent}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </GuideSection>
  )
}

export default async function PriceHub() {
  const chips = (await fetchAllChips()).map(summarize)
  const byPrice = (a: ChipSummary, b: ChipSummary) => a.cheapest.price - b.cheapest.price
  const gpus = chips.filter(c => c.category === "GPU").sort(byPrice)
  const cpus = chips.filter(c => c.category === "CPU").sort(byPrice)
  const board = storeLeaderboard(chips)
  const computedAt = new Date()
  const n = board.total ? 1 : 0
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "CollectionPage", "@id": `${site}/price#page`, name: "GPU and CPU prices in UAE today", description: "Live in-stock prices for graphics cards and processors at Amazon.ae, noon, Microless, Gear-Up and GCC Gamers, with a count of which store is cheapest on the most chips.", url: `${site}/price`, inLanguage: "en-AE", publisher: { "@id": `${site}/#organization` } },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: site },
        { "@type": "ListItem", position: 2, name: "UAE prices", item: `${site}/price` },
      ] },
    ],
  }
  return (
    <GuideShell
      crumbs={[{ label: "Home", href: "/" }, { label: "UAE prices" }]}
      title="UAE PC part prices today"
      sprite="gpu"
      meta={<>Tracking Amazon.ae, noon, Microless, Gear-Up and GCC Gamers <span aria-hidden="true">/</span> Updated hourly</>}
      lede={<p className="guide-lede">Pick a chip to see the cheapest in-stock price in the UAE, every store side by side and how the price has moved. Only prices seen in the last 7 days count.</p>}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <StoreLeaders board={board} at={computedAt} />
      <GuideSection id="gpus" marker={String(1 + n)} title={`Graphics cards (${gpus.length})`}>
        <ChipList chips={gpus} label="Graphics card prices" />
      </GuideSection>
      <GuideSection id="cpus" marker={String(2 + n)} title={`Processors (${cpus.length})`}>
        <ChipList chips={cpus} label="Processor prices" />
        <p><Link className="text-link" href="/reports/uae-pc-prices-december-2026">Read the December 2026 UAE price report</Link></p>
      </GuideSection>
    </GuideShell>
  )
}
