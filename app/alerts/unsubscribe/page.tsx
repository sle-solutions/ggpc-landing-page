import type { Metadata } from "next"
import Link from "next/link"
import { AlertLinkAction } from "@/components/alert-link-action"
import { GuideShell } from "@/components/guide-shell"
import { linkParams } from "@/lib/alerts/client"
import { apiBase } from "@/lib/order/quote"

export const metadata: Metadata = {
  title: "Turn off a price alert | GG PC",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams
  const link = linkParams(query.id, query.t)
  return (
    <GuideShell crumbs={[{ label: "Home", href: "/" }, { label: "Price alerts" }]} title="Turn off a price alert" meta="UAE price alerts" sprite="brief"
      lede={<p className="guide-lede">{link ? "Tap the button and we delete this alert. You will not get emails about it again." : "This link is not complete. Open it again from the email, or set a new alert from any price page."}</p>}>
      {link ? <AlertLinkAction apiUrl={apiBase()} kind="unsubscribe" id={link.id} t={link.t} /> : <p><Link className="text-link" href="/price">See UAE prices</Link></p>}
    </GuideShell>
  )
}
