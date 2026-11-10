/** The preloader curtain plays once per visit, on the first page. Hero animations wait for it only then. */
const CURTAIN_SECONDS = 2.0
let claimed = false
let shownAt = 0

export function claimIntro(show) {
  if (claimed) return false
  claimed = true
  if (show) shownAt = performance.now()
  return show
}

/** Seconds until the curtain has lifted (minimum 0.3s so entrance animations still play). */
export function introDelay() {
  if (!shownAt) return 0.3
  return Math.max(0.3, CURTAIN_SECONDS - (performance.now() - shownAt) / 1000)
}
