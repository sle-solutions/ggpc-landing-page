"use client"

import Link from "next/link"
import { useState } from "react"
import { Glyph } from "@/components/pixel"
import { postAlert } from "@/lib/alerts/client"

// Confirm and unsubscribe need a tap, not just a page load, so mail scanners that open links
// cannot switch alerts on or off by themselves.
export function AlertLinkAction({ apiUrl, kind, id, t }: { apiUrl: string; kind: "confirm" | "unsubscribe"; id: string; t: string }) {
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle")
  const [error, setError] = useState("")
  const [chip, setChip] = useState<string | null>(null)

  async function act() {
    setStatus("loading")
    const result = await postAlert(apiUrl, kind === "confirm" ? "/confirm" : "/unsubscribe", { id, t })
    if (!result.ok) { setStatus("error"); setError(result.error); return }
    setChip(typeof result.data.chip === "string" && /^[a-z0-9-]+$/.test(result.data.chip) ? result.data.chip : null)
    setStatus("done")
  }

  if (status === "done") {
    return kind === "confirm" ? (
      <div className="signup-success" role="status" aria-live="polite">
        <span className="success-icon"><Glyph name="trophy" size={32} /></span>
        <div>
          <strong>Alert on.</strong>
          <p>We will email you when the price drops. Every email has a link to turn it off.</p>
          {chip ? <p><Link className="text-link" href={`/price/${chip}-uae`}>See today&apos;s prices<Glyph name="arrowRight" size={16} /></Link></p> : null}
        </div>
      </div>
    ) : (
      <div className="signup-success" role="status" aria-live="polite">
        <span className="success-icon"><Glyph name="check" size={32} /></span>
        <div><strong>Alert off.</strong><p>We deleted it and will not email you about it again.</p></div>
      </div>
    )
  }

  return (
    <div className="alert-action">
      <button type="button" className="btn btn-primary" onClick={act} disabled={status === "loading"}>
        {status === "loading" && <span className="loading-pips" aria-hidden="true"><span /><span /><span /></span>}
        <span>{kind === "confirm" ? "Switch on my alert" : "Turn off this alert"}</span>
      </button>
      {status === "error" && <p className="form-error" role="alert">{error}</p>}
    </div>
  )
}
