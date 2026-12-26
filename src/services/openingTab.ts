const OPENED_KEY = "madani-hifz-opened";

/**
 * Opens the app on the Quran tab. Installed copies can keep their old start address (Today)
 * for good, so that address is redirected too, but only when the app has just been opened.
 */
export function openOnQuranTab(): void {
  try {
    if (sessionStorage.getItem(OPENED_KEY)) return;
    sessionStorage.setItem(OPENED_KEY, "1");
  } catch {
    // Without storage, a reload can't be told apart from opening the app
    return;
  }
  if (location.pathname === "/dashboard" && !location.search) {
    history.replaceState(null, "", "/surahs");
  }
}
