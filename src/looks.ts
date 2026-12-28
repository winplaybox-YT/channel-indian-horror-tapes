/** Look rotation, copied from Winplaybox/Remotion channels/looks.ts. Posts before LOOKS_FROM keep no look. */
export const LOOK = {
  from: "2026-11-22",
  signature: "night-vision",
  rotation: ["night-vision", "candlelight", "thermal-cam", "night-vision", "film-noir", "candlelight", "thermal-cam"],
} as const;

/** The look for post n on `date`. */
export function lookFor(n: number, date: string): string | undefined {
  if (date < LOOK.from || n < 1) return undefined;
  return LOOK.rotation[(n - 1) % LOOK.rotation.length];
}
