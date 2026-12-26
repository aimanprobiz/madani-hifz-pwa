/** The short side of a phone. Tablets and computers have room for the system's bars. */
const MAX_PHONE_PX = 500;

const isPhoneSideways = () =>
  window.screen.orientation.type.startsWith("landscape") &&
  Math.min(window.screen.width, window.screen.height) <= MAX_PHONE_PX;

/**
 * Hides the phone's own bars while it's held sideways, where they take much of the height.
 * iPhones don't let web apps ask for this, so nothing changes there.
 */
export function hideSystemBarsInLandscape(): void {
  const orientation = window.screen?.orientation;
  if (!document.fullscreenEnabled || !orientation) return;

  // Someone who brings the bars back keeps them until the phone is turned again
  let wasDismissed = false;

  const enter = () => {
    if (wasDismissed || document.fullscreenElement || !isPhoneSideways()) return;
    // The whole document, because sheets are drawn outside the app's root element
    document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
  };

  // Browsers allow this without a tap only while they are reporting the turn itself
  orientation.addEventListener("change", () => {
    wasDismissed = false;
    if (isPhoneSideways()) enter();
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  });

  // Covers opening the app when the phone is already sideways
  document.addEventListener("click", (e) => {
    const isField = e.target instanceof Element && e.target.closest("input, select, textarea");
    if (!isField) enter();
  });

  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement && document.visibilityState === "visible" && isPhoneSideways()) {
      wasDismissed = true;
    }
  });
}
