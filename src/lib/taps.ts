const DOUBLE_TAP_MS = 500;

/**
 * Kids often double-tap. Call this when a tap opens something new, so the second tap is ignored
 * instead of pressing whatever just appeared under the finger (an answer, a memory tile, or the
 * backdrop that closes a sheet).
 */
export function ignoreSecondTap() {
  const swallow = (e: MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener('click', swallow, true);
  window.setTimeout(() => window.removeEventListener('click', swallow, true), DOUBLE_TAP_MS);
}
