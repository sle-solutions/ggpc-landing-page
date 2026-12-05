import { test } from "node:test"
import assert from "node:assert/strict"
import { storeClickFrom, storeLinkAttrs, surfaceFor, STORE_CLICK_EVENT } from "@/lib/analytics/store-click"

test("store click events carry only store, page kind and lane", () => {
  assert.equal(STORE_CLICK_EVENT, "Store click")
  assert.deepEqual(storeClickFrom("noon", null, "/price/rtx-5070-uae"), { store: "noon", surface: "price" })
  assert.deepEqual(storeClickFrom("amazon_ae", "B", "/build/1.abc"), { store: "amazon_ae", surface: "build", lane: "B" })
  assert.deepEqual(storeClickFrom("gear_up", "A", "/builder"), { store: "gear_up", surface: "builder", lane: "A" })
})

test("unknown stores and lanes are not counted or passed through", () => {
  assert.equal(storeClickFrom("pcdubai", null, "/price"), null)
  assert.equal(storeClickFrom("", "A", "/price"), null)
  assert.equal(storeClickFrom(undefined, "A", "/price"), null)
  assert.deepEqual(storeClickFrom("microless", "C", "/"), { store: "microless", surface: "other" })
})

test("surfaces come from the first path segment only", () => {
  assert.equal(surfaceFor("/price"), "price")
  assert.equal(surfaceFor("/guides/pc-build-cost-uae"), "other")
  assert.equal(surfaceFor("/"), "other")
})

test("link attributes mark the store and optional lane", () => {
  assert.deepEqual(storeLinkAttrs("gcc_gamers"), { "data-store": "gcc_gamers" })
  assert.deepEqual(storeLinkAttrs("noon", "B"), { "data-store": "noon", "data-lane": "B" })
})
