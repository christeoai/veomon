// The guest download capability arrives in the URL fragment of the link sent
// by email. Fragments are never part of the HTTP request, but every script that
// runs on the page can read `location.hash`, so stripping it inside React (on
// first render, i.e. during hydration) leaves the whole page-load window open
// to any script that loads first: analytics, chat widgets, extensions.
//
// The snippet below is inlined as the first child of <head>, so it runs while
// the parser is still reading the document, before deferred, async and
// hydration-time scripts. It only acts on the guest access page, where it moves
// the capability out of the URL and into a window global for the React tree.
// Keep this string free of `</script>` and of application state beyond the
// fragment itself; it also has to stay ES5-parseable for older browsers.
export const GUEST_ACCESS_TOKEN_GLOBAL = "__veomonGuestAccessToken"

export const GUEST_ACCESS_EARLY_SCRIPT = `(function () {
  try {
    if (!/(^|\\/)digital-access\\/?$/.test(location.pathname)) return
    var fragment = location.hash.slice(1)
    if (!fragment) return
    var token = new URLSearchParams(fragment).get("token")
    history.replaceState(history.state, "", location.pathname + location.search)
    if (token) window.${GUEST_ACCESS_TOKEN_GLOBAL} = token
  } catch (error) {}
})()`
