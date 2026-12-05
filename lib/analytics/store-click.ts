import { RETAILER_IDS, type RetailerId } from "@/lib/order/types"

/**
 * Outbound store clicks, counted as Vercel Web Analytics custom events so retailer per-click or
 * per-sale deals can be pitched with real numbers. The event carries only the store, the kind of
 * page and the order lane: no product, price, URL, query string or visitor identifier.
 */
export const STORE_CLICK_EVENT = "Store click"
export type StoreClickSurface = "price" | "build" | "builder" | "other"
export type StoreClick = { store: RetailerId; surface: StoreClickSurface; lane?: "A" | "B" }

/** Attributes for an outbound store link: `<a {...storeLinkAttrs("noon")}>`. */
export function storeLinkAttrs(store: RetailerId, lane?: "A" | "B") {
  return lane ? { "data-store": store, "data-lane": lane } : { "data-store": store }
}

export function surfaceFor(pathname: string): StoreClickSurface {
  const first = pathname.split("/").filter(Boolean)[0]
  return first === "price" || first === "build" || first === "builder" ? first : "other"
}

export function storeClickFrom(store: string | null | undefined, lane: string | null | undefined, pathname: string): StoreClick | null {
  if (!store || !(RETAILER_IDS as readonly string[]).includes(store)) return null
  const click: StoreClick = { store: store as RetailerId, surface: surfaceFor(pathname) }
  if (lane === "A" || lane === "B") click.lane = lane
  return click
}
