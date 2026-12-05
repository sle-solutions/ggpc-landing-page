import { fetchLoadouts, type LoadoutResult, type LoadoutsResult } from "@/lib/order/loadouts"

// "Gaming PC for AED X in the UAE" pages: one live, all-in build per budget from GET /api/prices/loadouts.
// Budgets are all-in (parts + sourcing + build fee + buyer protection), like the web builder's tiers.
export const BUDGET_PAGES = [4500, 5000, 5500, 6000, 7000, 8000, 9000, 10000, 12000, 15000] as const
export type BudgetPage = (typeof BUDGET_PAGES)[number]
const API_MAX_BUDGETS = 4

export function budgetPath(budget: number): string { return `/gaming-pc/${budget}-aed` }

export function budgetFromParam(param: string): BudgetPage | null {
  const m = /^(\d{4,5})-aed$/.exec(param)
  if (!m) return null
  const n = Number(m[1])
  return (BUDGET_PAGES as readonly number[]).includes(n) ? (n as BudgetPage) : null
}

export function neighbours(budget: BudgetPage): { lower: BudgetPage | null; higher: BudgetPage | null } {
  const i = BUDGET_PAGES.indexOf(budget)
  return { lower: i > 0 ? BUDGET_PAGES[i - 1] : null, higher: i < BUDGET_PAGES.length - 1 ? BUDGET_PAGES[i + 1] : null }
}

/** The API takes at most four budgets per request, so larger lists are split and rejoined in order. */
export async function fetchBudgetLoadouts(budgets: readonly number[], fetcher: (b: readonly number[]) => Promise<LoadoutsResult> = fetchLoadouts): Promise<{ generatedAt: string; loadouts: LoadoutResult[] } | null> {
  const loadouts: LoadoutResult[] = []
  let generatedAt = ""
  for (let i = 0; i < budgets.length; i += API_MAX_BUDGETS) {
    const result = await fetcher(budgets.slice(i, i + API_MAX_BUDGETS))
    if ("error" in result) return null
    loadouts.push(...result.loadouts)
    if (!generatedAt || result.generatedAt < generatedAt) generatedAt = result.generatedAt
  }
  return { generatedAt, loadouts }
}
