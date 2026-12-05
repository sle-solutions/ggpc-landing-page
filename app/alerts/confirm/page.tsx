import type { Metadata } from "next"
import Link from "next/link"
import { AlertLinkAction } from "@/components/alert-link-action"
import { GuideShell } from "@/components/guide-shell"
import { linkParams } from "@/lib/alerts/client"
import { apiBase } from "@/lib/order/quote"

export const metadata: Metadata = {
  title: "Confirm your price alert | GG PC",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams
  const link = linkParams(query.id, query.t)
  return (
    <GuideShell crumbs={[{ label: "Home", href: "/" }, { label: "Price alerts" }]} title="Confirm your price alert" meta="UAE price alerts" sprite="chest"
      lede={<p className="guide-lede">{link ? "Tap the button to switch on your GG PC price alert. Until you do, we send nothing." : "This link is not complete. Open it again from the email, or set a new alert from any price page."}</p>}>
      {link ? <AlertLinkAction apiUrl={apiBase()} kind="confirm" id={link.id} t={link.t} /> : <p><Link className="text-link" href="/price">See UAE prices</Link></p>}
    </GuideShell>
  )
}
