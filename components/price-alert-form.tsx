"use client"

import { useRef, useState } from "react"
import type { FormEvent } from "react"
import { Glyph } from "@/components/pixel"
import { postAlert } from "@/lib/alerts/client"

// One email when the cheapest fresh in-stock UAE price for this chip drops (or hits a target).
// Double opt-in: nothing is sent until the visitor taps the link in the confirmation email.
export function PriceAlertForm({ apiUrl, category, chip, name, current }: { apiUrl: string; category: "GPU" | "CPU"; chip: string; name: string; current: number }) {
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">("idle")
  const [error, setError] = useState("")
  const inFlight = useRef(false)
  const id = `alert-${chip}`

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inFlight.current) return
    const form = event.currentTarget
    if (!form.checkValidity()) { form.reportValidity(); return }
    const data = new FormData(form)
    if (data.get("botcheck")) return
    inFlight.current = true
    setStatus("loading")
    setError("")
    const target = String(data.get("target") ?? "").trim()
    const result = await postAlert(apiUrl, "", { email: String(data.get("email") ?? "").trim(), category, chip, targetPrice: target || null, consent: data.get("consent") === "on" })
    inFlight.current = false
    if (result.ok) { setStatus("sent"); form.reset() } else { setStatus("error"); setError(result.error) }
  }

  if (status === "sent") {
    return (
      <div className="signup-success" role="status" aria-live="polite">
        <span className="success-icon"><Glyph name="check" size={32} /></span>
        <div><strong>Check your inbox.</strong><p>Tap the link in the email from GG PC to switch on your {name} alert. No link, no emails.</p></div>
      </div>
    )
  }

  return (
    <form className="waitlist price-alert" onSubmit={submit} aria-label={`Email alert for the ${name} price`} aria-busy={status === "loading"}>
      <label htmlFor={`${id}-email`}>Email address</label>
      <div className="signup-fields">
        <input id={`${id}-email`} type="email" name="email" autoComplete="email" inputMode="email" placeholder="you@example.com" required maxLength={254} disabled={status === "loading"} />
      </div>
      <label htmlFor={`${id}-target`}>Ping me under (AED, optional)</label>
      <div className="signup-fields">
        <input id={`${id}-target`} type="number" name="target" inputMode="decimal" min={1} max={100000} step="any" placeholder={`Any drop from ${Math.round(current).toLocaleString("en-US")}`} disabled={status === "loading"} />
      </div>
      <label className="price-alert-consent">
        <input type="checkbox" name="consent" required disabled={status === "loading"} />
        <span>Email me about this price only. One tap turns it off.</span>
      </label>
      <input type="checkbox" name="botcheck" className="honeypot" tabIndex={-1} aria-hidden="true" />
      <button type="submit" className="btn btn-primary" disabled={status === "loading"}>
        {status === "loading" && <span className="loading-pips" aria-hidden="true"><span /><span /><span /></span>}
        <span>{status === "loading" ? "Sending..." : "Set price alert"}</span>
      </button>
      {status === "error" && <p className="form-error" role="alert">{error}</p>}
      <p className="form-note">We check the latest UAE prices every hour and email at most once a day. <a href="/privacy">Privacy</a></p>
    </form>
  )
}
