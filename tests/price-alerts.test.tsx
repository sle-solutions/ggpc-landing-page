import assert from "node:assert/strict"
import { test } from "node:test"
import { renderToStaticMarkup } from "react-dom/server"
import { linkParams, postAlert } from "../lib/alerts/client"
import { allowPublicPageAnalytics, privateAlertPath } from "../lib/identity/protocol"
import { PriceAlertForm } from "../components/price-alert-form"
import { AlertLinkAction } from "../components/alert-link-action"

const reply = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })) as unknown as typeof fetch

test("alert requests go straight to the price API and map errors to plain messages", async () => {
  let seen: { url: string; body: unknown } | null = null
  const ok = (async (url: string, init: RequestInit) => { seen = { url, body: JSON.parse(String(init.body)) }; return new Response(JSON.stringify({ status: "check_email" }), { status: 202 }) }) as unknown as typeof fetch
  assert.deepEqual(await postAlert("https://api.test/api", "", { email: "a@b.co" }, ok), { ok: true, data: { status: "check_email" } })
  assert.deepEqual(seen, { url: "https://api.test/api/email-alerts", body: { email: "a@b.co" } })
  assert.deepEqual(await postAlert("https://api.test/api", "/confirm", {}, reply(400, { error: "This link is not valid or has expired." })), { ok: false, error: "This link is not valid or has expired." })
  assert.deepEqual(await postAlert("https://api.test/api", "", {}, reply(429, {})), { ok: false, error: "Too many tries. Wait a few minutes and try again." })
  assert.deepEqual(await postAlert("https://api.test/api", "", {}, reply(500, "x")), { ok: false, error: "Something went wrong. Try again." })
  const down = (async () => { throw new TypeError("offline") }) as unknown as typeof fetch
  assert.equal((await postAlert("https://api.test/api", "/unsubscribe", {}, down)).ok, false)
})

test("alert links need a uuid id and a 32 character token", () => {
  const id = "0f8fad5b-d9cb-469f-a165-70867728950e"
  const t = "a".repeat(31) + "_"
  assert.deepEqual(linkParams(id, t), { id, t })
  assert.equal(linkParams(id, "short"), null)
  assert.equal(linkParams("not-an-id", t), null)
  assert.equal(linkParams([id], t), null)
  assert.equal(linkParams(id, undefined), null)
})

test("alert link pages never send page analytics", () => {
  assert.equal(privateAlertPath("/alerts/confirm"), true)
  assert.equal(privateAlertPath("/alerts"), true)
  assert.equal(privateAlertPath("/alertsx"), false)
  assert.equal(allowPublicPageAnalytics("https://www.ggpc.app/alerts/unsubscribe?id=x&t=y"), false)
  assert.equal(allowPublicPageAnalytics("https://www.ggpc.app/price/rtx-5070-uae"), true)
})

test("the alert form asks for consent and promises nothing it cannot keep", () => {
  const html = renderToStaticMarkup(<PriceAlertForm apiUrl="https://api.test/api" category="GPU" chip="rtx-5070" name="RTX 5070" current={2999.4} />)
  assert.match(html, /type="checkbox" required="" name="consent"/)
  assert.match(html, /type="email"[^>]*required=""[^>]*name="email"/)
  assert.match(html, /Any drop from 2,999/)
  assert.match(html, /Set price alert/)
  assert.doesNotMatch(html, /[–—]/)
  const confirm = renderToStaticMarkup(<AlertLinkAction apiUrl="https://api.test/api" kind="confirm" id="i" t="t" />)
  assert.match(confirm, /Switch on my alert/)
  assert.match(renderToStaticMarkup(<AlertLinkAction apiUrl="https://api.test/api" kind="unsubscribe" id="i" t="t" />), /Turn off this alert/)
})
