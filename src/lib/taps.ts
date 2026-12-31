const DOUBLE_TAP_MS = 500;
const SAME_PLACE_PX = 40;

let lastTap: MouseEvent | null = null;
let firstTap: MouseEvent | null = null;

window.addEventListener(
  'click',
  (e) => {
    // A click from the keyboard has no place on the screen, so it is never a double tap
    if (e.detail === 0) return;
    lastTap = e;
    if (!firstTap) return;
    // The time of the finger, not of the page: a slow phone can be late with the second tap
    const isSoon = e.timeStamp - firstTap.timeStamp < DOUBLE_TAP_MS;
    const moved = Math.hypot(e.clientX - firstTap.clientX, e.clientY - firstTap.clientY);
    if (isSoon && moved <= SAME_PLACE_PX) {
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true
);

/**
 * Kids often double-tap. Call this when a tap opens or closes something, so the second tap is
 * ignored instead of pressing whatever just appeared under the finger (an answer, a PIN key, "I
 * gave the money", or the backdrop that closes a sheet). A quick tap somewhere else still works.
 */
export function ignoreSecondTap() {
  firstTap = lastTap;
}
