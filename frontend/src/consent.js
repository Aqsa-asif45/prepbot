// Remembers in this browser that the user agreed to the Privacy page (FR-32, NFR-05).
// Raise VERSION whenever the page changes what is sent or to whom, so everyone is asked again.
const KEY = 'prepbot-consent'
const VERSION = '3'

// Used when the browser blocks storage: the agreement then lasts until the tab is refreshed.
let agreedInThisTab = false

export function hasConsent() {
  try {
    return agreedInThisTab || localStorage.getItem(KEY) === VERSION
  } catch {
    return agreedInThisTab
  }
}

export function saveConsent(agreed) {
  agreedInThisTab = agreed
  try {
    if (agreed) localStorage.setItem(KEY, VERSION)
    else localStorage.removeItem(KEY)
  } catch {
    // Storage is blocked; agreedInThisTab still works.
  }
}
