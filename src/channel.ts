/**
 * Indian Horror Tapes channel config, ported from the "indian-horror-tapes" entry of Winplaybox/Remotion
 * channels/channels.ts. Published posts depend on these exact strings: tests/parity.test.ts checks posts 1-60 against
 * the live repo.
 */
import type { StoryDiorama } from "@winplaybox/style-vhs-tapes";
import { horrorTapeForDay, horrorTapeMeta } from "../content/indian-horror-tapes/tapes";
import { lookFor } from "./looks";
import { dateOfPost, SLOTS, START_DATE } from "./schedule";
import type { VoiceLine } from "./voice";

export const CHANNEL = {
  id: "indian-horror-tapes",
  name: "Indian Horror Tapes",
  composition: "EpicBharatSaga",
  startDate: START_DATE,
  slots: SLOTS,
  youtubeHandle: "@IndianHorrorTapes",
  youtubeTokenSecret: "YT_TOKEN_INDIAN_HORROR_TAPES",
  metaSecretPrefix: "META_INDIAN_HORROR_TAPES",
  pinterestSecretPrefix: "PINTEREST_INDIAN_HORROR_TAPES",
} as const;

export interface PostMeta { title: string; description: string; tags: string[]; caption: string; language: string; categoryId: string }

/** Render props for post n, with its channel look. */
export function resolve(n: number): StoryDiorama {
  const p = horrorTapeForDay(n);
  const style = lookFor(n, dateOfPost(n));
  return style ? { ...p, style } : p;
}

export const meta = (n: number): PostMeta => horrorTapeMeta(n);

/** One narration line per scene, named like the live scripts/post.ts names them. */
export const voice = (n: number): VoiceLine[] =>
  horrorTapeForDay(n).scenes.map((s, i) => ({ file: `scene-${i + 1}.wav`, text: s.narration ?? "" }));
