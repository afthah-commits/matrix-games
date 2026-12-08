/**
 * Best-effort Poki-style browser fullscreen helpers.
 * Safe no-ops on unsupported webviews or when user gesture is absent.
 */
export function requestGameFullscreen(): void {
  if (typeof document === 'undefined') return;
  if (document.fullscreenElement) return;
  try {
    const req = document.documentElement.requestFullscreen;
    if (typeof req === 'function') {
      const res = req.call(document.documentElement);
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    }
  } catch {
    // Ignore denied fullscreen requests cleanly
  }
}

export function exitGameFullscreen(): void {
  if (typeof document === 'undefined') return;
  if (!document.fullscreenElement) return;
  try {
    const ex = document.exitFullscreen;
    if (typeof ex === 'function') {
      const res = ex.call(document);
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    }
  } catch {
    // Ignore exit fullscreen errors cleanly
  }
}
