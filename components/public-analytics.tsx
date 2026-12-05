"use client"
import { useEffect } from "react"
import { usePathname } from "next/navigation"
import { Analytics } from "@vercel/analytics/next"
import { track } from "@vercel/analytics"
import {
  privateIdentityPath,
  privateReceiptPath,
  privateAlertPath,
  allowPublicPageAnalytics,
} from "@/lib/identity/protocol"
import { STORE_CLICK_EVENT, storeClickFrom } from "@/lib/analytics/store-click"

/** Counts clicks on links marked with storeLinkAttrs(); see lib/analytics/store-click.ts. */
function StoreClickCounter() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[data-store]")
      if (!link) return
      const click = storeClickFrom(link.getAttribute("data-store"), link.getAttribute("data-lane"), window.location.pathname)
      if (click) track(STORE_CLICK_EVENT, click)
    }
    // Capture phase, so middle-click and new-tab opens are counted before navigation.
    document.addEventListener("click", onClick, true)
    document.addEventListener("auxclick", onClick, true)
    return () => {
      document.removeEventListener("click", onClick, true)
      document.removeEventListener("auxclick", onClick, true)
    }
  }, [])
  return null
}

/** Authentication, private dashboard and order-receipt pages never mount a page-analytics sender. */
export function PublicAnalytics() {
  const path = usePathname()
  return !path || privateIdentityPath(path) || privateReceiptPath(path) || privateAlertPath(path) ? null : (
    <>
      <Analytics
        beforeSend={(event) =>
          allowPublicPageAnalytics(event.url) ? event : null
        }
      />
      <StoreClickCounter />
    </>
  )
}
