// The API gives each Google button a five-minute, one-use challenge.
// Idle pages must not keep the server awake or display a failed sign-in.
export function watchGoogleButton(
  browser: Window, requestedAt: number, idle: () => void, resume: () => void,
) {
  const expires = requestedAt + 300_000;
  let stopped = false;
  const timer = browser.setTimeout(() => {
    if (!stopped) idle();
  }, Math.max(0, expires - Date.now()));

  function returned() {
    // Background tabs can suspend timers. Start over when the tab is visible
    // again, without selecting an identity or submitting a credential.
    if (!stopped && !browser.document.hidden && Date.now() >= expires) {
      stop();
      resume();
    }
  }
  function stop() {
    stopped = true;
    browser.clearTimeout(timer);
    browser.removeEventListener("focus", returned);
    browser.document.removeEventListener("visibilitychange", returned);
  }
  browser.addEventListener("focus", returned);
  browser.document.addEventListener("visibilitychange", returned);
  return stop;
}
