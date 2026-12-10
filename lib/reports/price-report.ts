import { cheapestPerStore, dubaiDay, groupChips, median, PRICE_CATEGORIES, withinBand, type Chip, type PriceCategory } from "@/lib/prices/catalog"
import { RETAILER_IDS, RETAILER_NAMES, type RetailerId } from "@/lib/order/types"

// Pure logic behind the frozen price reports (data/reports/*.json). Cleaning rules come from the live price pages.

export const BASELINE_MIN_AGE_DAYS = 14
// A bigger jump is more often a different seller or a bad listing than a real price change.
export const MAX_MOVE = 0.3
const TOP_GAPS = 10
const TOP_MOVERS = 5

export interface HistoryPoint { price: number | string; inStock: boolean; recordedAt: string; store?: { name?: string } }
export type Histories = Record<string, HistoryPoint[]>

export interface StorePrice { store: RetailerId; price: number; name: string; lastChecked: string }
export interface Gap { slug: string; chip: string; category: PriceCategory; low: StorePrice; high: StorePrice; stores: number; gap: number; gapPct: number }
export interface Mover { slug: string; chip: string; name: string; store: RetailerId; from: number; fromDate: string; to: number; checkedDate: string; change: number; changePct: number }
export interface StoreWins { chips: number; stores: Array<{ store: RetailerId; count: number; pct: number }> }

export interface PriceReport {
  date: string
  generatedAt: string
  coverage: { chips: number; multiStoreChips: number; listings: number; firstHistoryDate: string; checkedFrom: string; checkedTo: string; byStore: Array<{ store: RetailerId; listings: number; latestCheck: string }> }
  cheapest: { all: StoreWins; GPU: StoreWins; CPU: StoreWins }
  gaps: { chips: number; medianAed: number; medianPct: number; top: Gap[] }
  movers: { compared: number; changed: number; leftOut: number; drops: Mover[]; rises: Mover[] }
  findings: string[]
}

const round = (n: number) => Math.round(n * 100) / 100
const plainDashes = (s: string) => s.replace(/[‐-―−]/g, "-")

export const money = (n: number) => `AED ${n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`
export const longDate = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })

// In-stock offers inside the median band on both sides, so one wild listing cannot make a "gap".
function cleanChips(components: Parameters<typeof groupChips>[1], now: number): Chip[] {
  return PRICE_CATEGORIES.flatMap(c => groupChips(c, components, now))
    .map(chip => ({ ...chip, offers: chip.offers.filter(o => o.inStock && withinBand(o.price, chip.mid)) }))
    .filter(chip => chip.offers.length > 0)
    .sort((a, b) => a.slug.localeCompare(b.slug))
}

// Ties count for every tied store, so shares can add up to more than 100%.
export function storeWins(chips: Chip[]): StoreWins {
  const multi = chips.map(cheapestPerStore).filter(p => p.length > 1)
  const stores = RETAILER_IDS.map(store => {
    const count = multi.filter(p => p.some(o => o.retailer === store && o.price === p[0].price)).length
    return { store, count, pct: multi.length ? Math.round((count / multi.length) * 100) : 0 }
  }).sort((a, b) => b.count - a.count)
  return { chips: multi.length, stores }
}

export function storeGaps(chips: Chip[]): Gap[] {
  const side = (o: Chip["offers"][number]): StorePrice => ({ store: o.retailer, price: o.price, name: plainDashes(o.name), lastChecked: o.lastChecked })
  return chips.flatMap(chip => {
    const per = cheapestPerStore(chip)
    if (per.length < 2) return []
    const low = per[0], high = per[per.length - 1]
    return [{ slug: chip.slug, chip: chip.name, category: chip.category, low: side(low), high: side(high), stores: per.length, gap: round(high.price - low.price), gapPct: round(((high.price - low.price) / low.price) * 100) }]
  }).sort((a, b) => b.gap - a.gap || a.slug.localeCompare(b.slug))
}

// Two different prices from one check means the listing mixes two products or sellers.
function twoPricesAtOnce(points: HistoryPoint[]): boolean {
  return points.some((p, i) => i > 0 && Date.parse(p.recordedAt) - Date.parse(points[i - 1].recordedAt) < 10 * 60_000 && Number(p.price) !== Number(points[i - 1].price))
}

// Same card at the same store only: its first recorded price (at least 14 days old) against its price now.
export function movers(chips: Chip[], histories: Histories, now: number): PriceReport["movers"] {
  const cutoff = now - BASELINE_MIN_AGE_DAYS * 86_400_000
  const found: Mover[] = []
  let compared = 0, leftOut = 0
  for (const chip of chips) {
    for (const o of chip.offers) {
      const points = (histories[o.componentId] ?? [])
        .filter(p => p.store?.name === o.retailer && Number.isFinite(Date.parse(p.recordedAt)))
        .sort((a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt))
      const first = points[0]
      if (!first || !first.inStock || Date.parse(first.recordedAt) > cutoff) continue
      const from = round(Number(first.price))
      if (!(from > 0)) continue
      compared++
      const change = round(o.price - from)
      if (Math.abs(change) < 1) continue
      if (twoPricesAtOnce(points) || !withinBand(from, chip.mid) || Math.abs(change / from) > MAX_MOVE) { leftOut++; continue }
      found.push({ slug: chip.slug, chip: chip.name, name: plainDashes(o.name), store: o.retailer, from, fromDate: dubaiDay(first.recordedAt), to: o.price, checkedDate: dubaiDay(o.lastChecked), change, changePct: round((change / from) * 100) })
    }
  }
  const order = (a: Mover, b: Mover) => Math.abs(b.change) - Math.abs(a.change) || a.name.localeCompare(b.name)
  return { compared, changed: found.length + leftOut, leftOut, drops: found.filter(m => m.change < 0).sort(order).slice(0, TOP_MOVERS), rises: found.filter(m => m.change > 0).sort(order).slice(0, TOP_MOVERS) }
}

function findings(r: Omit<PriceReport, "findings">): string[] {
  const asOf = `In GG PC's ${longDate(r.date)} snapshot of UAE stores`
  const out: string[] = []
  const { gaps, cheapest } = r
  if (gaps.chips) out.push(`${asOf}, the median gap between the cheapest and priciest store for the same graphics or processor chip was ${money(gaps.medianAed)} (${Math.round(gaps.medianPct)}%), across ${gaps.chips} chips in stock at two or more stores.`)
  const gpu = cheapest.GPU.stores[0], cpu = cheapest.CPU.stores[0]
  if (gpu?.count && cpu?.count) {
    const leaders = (w: StoreWins) => w.stores.filter(s => s.count === w.stores[0].count).map(s => RETAILER_NAMES[s.store]).join(" and ")
    const part = (w: StoreWins, noun: string) => {
      const top = w.stores[0], tied = w.stores.filter(s => s.count === top.count).length > 1
      return `${leaders(w)} ${tied ? "tied for" : "had"} the lowest price most often for ${noun} (${tied ? "each on " : ""}${top.count} of ${w.chips}, ${top.pct}%)`
    }
    out.push(`${asOf}, ${part(cheapest.GPU, "graphics chips")}, while ${part(cheapest.CPU, "processors")}, counting chips sold by two or more stores.`)
  }
  const g = gaps.top[0]
  if (g) out.push(`${asOf}, the widest gap was on the ${g.chip}: the cheapest card or version was ${money(g.low.price)} at ${RETAILER_NAMES[g.low.store]} and ${money(g.high.price)} at ${RETAILER_NAMES[g.high.store]}, a difference of ${money(g.gap)} between listings that can be different models.`)
  const d = r.movers.drops[0]
  if (d) out.push(`${asOf}, the largest like-for-like drop we trust was ${money(-d.change)} on one ${d.chip} listing at ${RETAILER_NAMES[d.store]}, from ${money(d.from)} on ${longDate(d.fromDate)} to ${money(d.to)} when last checked on ${longDate(d.checkedDate)}.`)
  return out
}

export function buildReport(components: Parameters<typeof groupChips>[1], histories: Histories, now: number): PriceReport {
  const chips = cleanChips(components, now)
  const offers = chips.flatMap(c => c.offers)
  const gaps = storeGaps(chips)
  const checked = offers.map(o => o.lastChecked).sort()
  const used = new Set(offers.map(o => o.componentId))
  const recorded = [...used].flatMap(id => (histories[id] ?? []).map(p => p.recordedAt)).sort()
  const base = {
    date: dubaiDay(now),
    generatedAt: new Date(now).toISOString(),
    coverage: {
      chips: chips.length,
      multiStoreChips: gaps.length,
      listings: offers.length,
      firstHistoryDate: dubaiDay(recorded[0] ?? now),
      checkedFrom: dubaiDay(checked[0] ?? now),
      checkedTo: dubaiDay(checked[checked.length - 1] ?? now),
      byStore: RETAILER_IDS.map(store => {
        const mine = offers.filter(o => o.retailer === store).map(o => o.lastChecked).sort()
        return { store, listings: mine.length, latestCheck: mine.length ? dubaiDay(mine[mine.length - 1]) : "" }
      }),
    },
    cheapest: { all: storeWins(chips), GPU: storeWins(chips.filter(c => c.category === "GPU")), CPU: storeWins(chips.filter(c => c.category === "CPU")) },
    gaps: { chips: gaps.length, medianAed: round(median(gaps.map(g => g.gap)) ?? 0), medianPct: round(median(gaps.map(g => g.gapPct)) ?? 0), top: gaps.slice(0, TOP_GAPS) },
    movers: movers(chips, histories, now),
  }
  return { ...base, findings: findings(base) }
}
