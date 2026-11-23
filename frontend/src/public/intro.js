/**
 * The preloader curtain plays once per browser session, on the first page if that page is Home.
 * Hero animations wait for it only then. Keep CURTAIN_SECONDS in step with .curtain in site.css.
 */
const CURTAIN_SECONDS = 0.9
const SEEN_KEY = 'ni_intro_seen'
let claimed = false
let shownAt = 0

export function claimIntro(show) {
  if (claimed) return false
  claimed = true
  if (show) {
    try {
      if (sessionStorage.getItem(SEEN_KEY)) show = false
      else sessionStorage.setItem(SEEN_KEY, '1')
    } catch {
      // Storage blocked (private mode etc.): fall back to once per page load.
    }
  }
  if (show) shownAt = performance.now()
  return show
}

/** Seconds until the curtain has lifted (minimum 0.3s so entrance animations still play). */
export function introDelay() {
  if (!shownAt) return 0.3
  return Math.max(0.3, CURTAIN_SECONDS - (performance.now() - shownAt) / 1000)
}
