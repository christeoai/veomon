"use client"

import { useSyncExternalStore } from "react"

const subscribe = () => () => {}

/**
 * False during server rendering and the hydration pass, true afterwards.
 * Lets statically rendered markup defer to a value that only exists in the
 * browser (the current URL's query string, for example) without an effect that
 * sets state after mount.
 */
const useHydrated = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  )

export default useHydrated
