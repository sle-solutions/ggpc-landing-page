// Website price alerts (double opt-in). The browser talks to the price API directly
// (POST /api/email-alerts, /confirm, /unsubscribe) so its rate limits see the visitor's own IP.
// The API owns storage, sending and the price check; see extension/server/services/email-alerts.ts.

export type AlertResult = { ok: true; data: Record<string, unknown> } | { ok: false; error: string }

export async function postAlert(apiUrl: string, path: "" | "/confirm" | "/unsubscribe", body: Record<string, unknown>, fetchImpl: typeof fetch = fetch): Promise<AlertResult> {
  try {
    const response = await fetchImpl(`${apiUrl}/email-alerts${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    })
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>
    if (response.ok) return { ok: true, data }
    if (response.status === 429) return { ok: false, error: "Too many tries. Wait a few minutes and try again." }
    return { ok: false, error: typeof data.error === "string" ? data.error : "Something went wrong. Try again." }
  } catch {
    return { ok: false, error: "Could not reach GG PC. Check your connection and try again." }
  }
}

/** Alert links carry an id and a 32 character token. Anything else is not worth sending. */
export function linkParams(id: unknown, t: unknown): { id: string; t: string } | null {
  if (typeof id !== "string" || typeof t !== "string") return null
  if (!/^[0-9a-f-]{36}$/.test(id) || !/^[A-Za-z0-9_-]{32}$/.test(t)) return null
  return { id, t }
}
