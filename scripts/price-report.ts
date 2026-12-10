// Writes a frozen price report: npx tsx scripts/price-report.ts 2026-12 [--force]
// A published report is cited with its numbers, so an existing file is never overwritten without --force.
import { existsSync, mkdirSync, writeFileSync } from "node:fs"
import { apiBase } from "../lib/order/quote"
import { PRICE_CATEGORIES } from "../lib/prices/catalog"
import { buildReport, type Histories } from "../lib/reports/price-report"

interface ApiComponent { id: string; modelKey?: string | null; prices?: unknown[] }
interface ApiBody { data: ApiComponent[]; pagination?: { hasMore?: boolean }; priceHistory: Histories[string] }

async function getJson(path: string): Promise<ApiBody> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${apiBase()}${path}`, { signal: AbortSignal.timeout(30_000) })
      if (!response.ok) throw new Error(`price API ${response.status} for ${path}`)
      return (await response.json()) as ApiBody
    } catch (error) {
      if (attempt === 4) throw error
      await new Promise(resolve => setTimeout(resolve, attempt * 3000))
    }
  }
}

async function main() {
  const month = process.argv[2]
  if (!/^\d{4}-\d{2}$/.test(month ?? "")) throw new Error("usage: price-report.ts YYYY-MM [--force]")
  const file = `data/reports/${month}.json`
  if (existsSync(file) && !process.argv.includes("--force")) throw new Error(`${file} is frozen; pass --force to replace it`)
  const components: ApiComponent[] = []
  for (const category of PRICE_CATEGORIES) {
    for (let offset = 0; ; offset += 200) {
      const page = await getJson(`/components?category=${category}&limit=200&offset=${offset}`)
      components.push(...page.data)
      if (page.pagination?.hasMore !== true) break
    }
  }
  const ids = components.filter(c => c.modelKey && c.prices?.length).map(c => c.id)
  const histories: Histories = {}
  let next = 0
  await Promise.all(Array.from({ length: 5 }, async () => {
    while (next < ids.length) {
      const id = ids[next++]
      histories[id] = (await getJson(`/components/${encodeURIComponent(id)}/prices?days=90`)).priceHistory
    }
  }))
  const report = buildReport(components, histories, Date.now())
  mkdirSync("data/reports", { recursive: true })
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`)
  console.log(`${file}\n${report.findings.join("\n")}`)
}

main().catch(error => { console.error(error); process.exit(1) })
