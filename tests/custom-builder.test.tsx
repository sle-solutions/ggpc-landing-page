import assert from "node:assert/strict"
import { test } from "node:test"
import { catalogPart } from "../lib/order/builder-catalog"
import { suggestBuild } from "../app/builder/actions"
import { partsCapAed } from "../lib/order/loadouts"
import { renderToStaticMarkup } from "react-dom/server"
import BuilderPage from "../app/builder/page"

test("the builder requests a budget recommendation and keeps manual selection available if it fails", async () => {
  const previous = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => { calls++; throw Error("unexpected request") }
  try {
    const html = renderToStaticMarkup(await BuilderPage({ searchParams: Promise.resolve({}) }))
    assert.equal(calls, 1)
    assert.match(html, /Your total budget/)
    assert.equal((html.match(/aria-label="Choose /g) ?? []).length, 8)
    assert.doesNotMatch(html, /href="\/build\//)
  } finally { globalThis.fetch = previous }
})

test("custom suggestions request the entered budget after fees and keep an empty result explicit", async () => {
  const previous = globalThis.fetch
  let url = ""
  globalThis.fetch = async input => {
    url = String(input)
    return Response.json({ generatedAt: new Date().toISOString(), loadouts: [{ budget: partsCapAed(6321), error: "nothing_fits" }] })
  }
  try {
    assert.match((await suggestBuild(6321)).error ?? "", /No complete suggestion/)
    assert.equal(new URL(url).searchParams.get("budgets"), String(partsCapAed(6321)))
  } finally { globalThis.fetch = previous }
})

test("an empty suggestion offers the smallest all-in budget that reaches the API's cheapest complete build", async () => {
  const previous = globalThis.fetch
  globalThis.fetch = async () => Response.json({ generatedAt: new Date().toISOString(), loadouts: [{ budget: partsCapAed(5000), error: "nothing_fits", minBudget: 4473 }] })
  try {
    const result = await suggestBuild(5000)
    assert.ok("suggestedBudget" in result && result.suggestedBudget)
    assert.ok(partsCapAed(result.suggestedBudget) >= 4473)
    assert.ok(partsCapAed(result.suggestedBudget - 1) < 4473)
    assert.match(result.error, new RegExp(`needs AED ${result.suggestedBudget.toLocaleString("en-US")} all-in`))
    assert.doesNotMatch(result.error, /[\u2013\u2014]/)
  } finally { globalThis.fetch = previous }
})

test("the builder page offers the workable budget when the default tier has no complete build", async () => {
  const previous = globalThis.fetch
  globalThis.fetch = async input => {
    const budgets = new URL(String(input)).searchParams.get("budgets")!.split(",").map(Number)
    return Response.json({ generatedAt: new Date().toISOString(), loadouts: budgets.map(budget => ({ budget, error: "nothing_fits", minBudget: Math.max(4473, budget + 1) })) })
  }
  try {
    const html = renderToStaticMarkup(await BuilderPage({ searchParams: Promise.resolve({}) }))
    assert.match(html, /The cheapest one we can find needs AED 5,341 all-in/)
    assert.match(html, />Use <!-- -->AED 5,341<\/button>|>Use AED 5,341<\/button>/)
  } finally { globalThis.fetch = previous }
})

test("the catalog picker only offers an eligible part with its own recent UAE listing and exact SKU", () => {
  const now = Date.parse("2026-11-19T12:00:00Z")
  const offer = { store: { name: "amazon_ae" as const }, retailerSku: "B0TEST1234", title: "AMD Ryzen 5 5600X Desktop Processor",
    price: 500, url: "https://www.amazon.ae/dp/B0TEST1234", inStock: true, lastSeenAt: new Date(now - 3600000).toISOString() }
  const pick = (override: Partial<typeof offer> = {}) => catalogPart({ id: "test", category: "CPU", listings: [{ ...offer, ...override }] }, "CPU", now)
  assert.equal(pick()?.ageSeconds, 3600)
  for (const override of [{ title: "CPU pin repair kit for Ryzen 5 5600X" }, { url: "https://amazon.com/dp/B0TEST1234" },
    { retailerSku: "OTHER" }, { inStock: false }, { price: 0 }, { lastSeenAt: "2026-10-01T12:00:00Z" }]) {
    assert.equal(pick(override), null)
  }
})
