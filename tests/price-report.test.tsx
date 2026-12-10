import assert from "node:assert/strict"
import { test } from "node:test"
import { buildReport } from "../lib/reports/price-report"

const now = Date.parse("2026-12-11T08:00:00Z")
const recent = new Date(now - 3600_000).toISOString()
const price = (store: string, amount: number) => ({ price: amount, inStock: true, url: `https://www.example.ae/${store}/${amount}`, lastChecked: recent, store: { name: store } })
const card = (id: string, slug: string, prices: unknown[]) => ({ id, name: `Card \u2013 ${id}`, category: "GPU", modelKey: `gpu:${slug}:brand:${id}`, prices })
const point = (store: string, amount: number, recordedAt: string, inStock = true) => ({ price: amount, inStock, recordedAt, store: { name: store } })

test("store gaps and wins use the cheapest in-stock offer per store inside the median band", () => {
  const report = buildReport([
    card("a", "rtx-5070", [price("noon", 3000), price("amazon_ae", 3400), price("gear_up", 9999)]),
    card("b", "rtx-5070", [price("noon", 3200), price("microless", 3500)]),
    card("c", "rtx-5080", [price("noon", 5000)]),
  ], {}, now)
  assert.equal(report.gaps.chips, 1)
  assert.equal(report.gaps.medianAed, 500)
  assert.equal(report.gaps.top[0].low.store, "noon")
  assert.equal(report.gaps.top[0].high.store, "microless")
  assert.equal(report.gaps.top[0].low.name, "Card - a")
  assert.deepEqual(report.cheapest.GPU.stores[0], { store: "noon", count: 1, pct: 100 })
  assert.equal(report.date, "2026-12-11")
  assert.ok(report.findings.every(f => !/[\u2013\u2014]/.test(f)))
})

test("movers are like-for-like, at least 14 days old, in stock both times and not wild jumps", () => {
  const report = buildReport([
    card("drop", "rtx-5070", [price("noon", 2900), price("amazon_ae", 3000)]),
    card("rise", "rtx-5070", [price("microless", 3300)]),
    card("jump", "rtx-5070", [price("gear_up", 4500)]),
    card("young", "rtx-5070", [price("gcc_gamers", 3000)]),
    card("flip", "rtx-5070", [price("noon", 3100)]),
  ], {
    drop: [point("noon", 3200, "2026-11-10T08:00:00Z"), point("noon", 2900, "2026-12-09T08:00:00Z"), point("amazon_ae", 3500, "2026-11-10T08:00:00Z", false)],
    rise: [point("microless", 3000, "2026-11-12T08:00:00Z")],
    jump: [point("gear_up", 3000, "2026-11-12T08:00:00Z")],
    young: [point("gcc_gamers", 3500, "2026-12-01T08:00:00Z")],
    flip: [point("noon", 3000, "2026-11-12T08:00:00Z"), point("noon", 3400, "2026-12-09T08:00:00Z"), point("noon", 3100, "2026-12-09T08:00:30Z")],
  }, now)
  assert.deepEqual(report.movers.drops.map(m => [m.store, m.change, m.fromDate]), [["noon", -300, "2026-11-10"]])
  assert.deepEqual(report.movers.rises.map(m => [m.store, m.change]), [["microless", 300]])
  assert.equal(report.movers.compared, 4)
  assert.equal(report.movers.leftOut, 2)
})
