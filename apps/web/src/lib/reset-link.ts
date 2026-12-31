// A reset link can open in the tab that requested it. The browser then
// changes only the fragment and React does not mount a new page.
export function watchResetLink(browser: Window, receive: (proof: string | null) => void) {
  function read() {
    const hash = browser.location.hash;
    if (!hash) {
      receive(null);
      return;
    }
    browser.history.replaceState(browser.history.state, "", browser.location.pathname);
    receive(/^#[a-f0-9]{64}$/.test(hash) ? hash.slice(1) : "");
  }

  // Session hydration can remount the page. Only the surviving mount may
  // consume the one-time link, before any third-party script is loaded.
  const timer = browser.setTimeout(read, 0);
  function changed() {
    browser.clearTimeout(timer);
    read();
  }
  browser.addEventListener("hashchange", changed);
  return () => {
    browser.clearTimeout(timer);
    browser.removeEventListener("hashchange", changed);
  };
}
