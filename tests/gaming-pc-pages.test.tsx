import { test } from "node:test"
import assert from "node:assert/strict"
import { BUDGET_PAGES, budgetFromParam, budgetPath, fetchBudgetLoadouts, neighbours } from "../lib/gaming-pc/budgets"
import type { LoadoutsResult } from "../lib/order/loadouts"

test("budget slugs round trip and only listed budgets resolve", () => {
  for (const b of BUDGET_PAGES) assert.equal(budgetFromParam(budgetPath(b).split("/").pop()!), b)
  assert.equal(budgetFromParam("6000-aed"), 6000)
  assert.equal(budgetFromParam("6001-aed"), null)
  assert.equal(budgetFromParam("6000"), null)
  assert.equal(budgetFromParam("aed-6000"), null)
})

test("neighbours stop at the ends", () => {
  assert.deepEqual(neighbours(4500), { lower: null, higher: 5000 })
  assert.deepEqual(neighbours(15000), { lower: 12000, higher: null })
})

test("budgets are fetched four at a time and rejoined in order", async () => {
  const calls: number[][] = []
  const fetcher = async (b: readonly number[]): Promise<LoadoutsResult> => {
    calls.push([...b])
    return { generatedAt: `2026-12-05T10:0${calls.length}:00Z`, loadouts: b.map(budget => ({ budget, error: "nothing_fits" as const })) }
  }
  const r = await fetchBudgetLoadouts([1, 2, 3, 4, 5, 6], fetcher)
  assert.deepEqual(calls, [[1, 2, 3, 4], [5, 6]])
  assert.deepEqual(r?.loadouts.map(l => l.budget), [1, 2, 3, 4, 5, 6])
  assert.equal(r?.generatedAt, "2026-12-05T10:01:00Z")
})

test("any failed batch fails the whole fetch", async () => {
  const r = await fetchBudgetLoadouts([1, 2, 3, 4, 5], async b => (b[0] === 5 ? { error: "api_down" } : { generatedAt: "2026-12-05T10:00:00Z", loadouts: [] }))
  assert.equal(r, null)
})
