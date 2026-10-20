// Match the road to the visible portrait viewport, below the 64px HUD.
export function battlefieldHeight(width: number, height: number, mobile: boolean) {
  return mobile && height > width
    ? Math.round(Math.max(900, Math.min(1800, 800 * (height - 64) / Math.max(1, width))))
    : 900;
}
