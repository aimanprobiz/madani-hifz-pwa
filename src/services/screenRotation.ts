/**
 * Copies of the app installed before landscape support still hold a "portrait only" setting,
 * which Android refreshes late. This overrides it, and still follows the phone's auto-rotate.
 * Browsers that don't support it already rotate, so a refusal is ignored.
 */
export function allowRotation(): void {
  const orientation = window.screen?.orientation as
    | (ScreenOrientation & { lock?: (type: "any") => Promise<void> })
    | undefined;
  if (!orientation?.lock) return;

  const request = () => {
    if (document.visibilityState !== "visible") return;
    try {
      orientation.lock?.("any").catch(() => {});
    } catch {
      // Not supported here
    }
  };
  request();
  // Refused while the app is hidden, so ask again when it's opened
  document.addEventListener("visibilitychange", request);
  // Leaving full screen can drop the request
  document.addEventListener("fullscreenchange", request);
}
