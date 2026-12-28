/** Narration settings and gate: every scene gets an audible clip and lasts long enough for it. Pure, no private code. */
export interface VoiceLine { file: string; text: string }
export interface Clip { file: string; dur: number; meanDb: number }

/** HORROR_NARRATOR in Winplaybox/Remotion channels/voices.ts. The first engine that manages every line of a post wins. */
export const VOICE = {
  engines: ["kokoro", "gemini", "edge"],
  kokoro: "hm_omega",
  kokoroSpeed: 0.9,
  gemini: "Charon",
  geminiStyle: "Say this in Hindi like a late-night horror radio storyteller — low, slow, hushed, with tense pauses",
  edge: "hi-IN-MadhurNeural",
  edgeRate: "-4%",
} as const;
export const MIN_SECONDS = 0.3;
export const MIN_MEAN_DB = -35;

export function voiceArgs(): string[] {
  return ["--engine", "auto", "--engines", VOICE.engines.join(","), "--kokoro-voice", VOICE.kokoro, "--kokoro-speed", String(VOICE.kokoroSpeed),
    "--gemini-voice", VOICE.gemini, "--gemini-style", VOICE.geminiStyle, "--edge-voice", VOICE.edge, `--edge-rate=${VOICE.edgeRate}`];
}

/** Port of the live fitScenesToVoice: a scene is at least as long as its clip + a breath. */
export function fitScenes<T extends { seconds: number }>(scenes: T[], durations: (number | undefined)[], breath = 0.4): T[] {
  return scenes.map((s, i) => {
    const d = durations[i];
    return d === undefined ? s : { ...s, seconds: Math.max(s.seconds, Math.round((d + breath) * 10) / 10) };
  });
}

export function qaVoice(lines: VoiceLine[], clips: Clip[]): string[] {
  const out: string[] = [];
  const byFile = new Map(clips.map((c) => [c.file, c]));
  for (const l of lines) {
    const c = byFile.get(l.file);
    if (!c) { out.push(`voice ${l.file}: no clip`); continue; }
    if (!(c.dur >= MIN_SECONDS)) out.push(`voice ${l.file}: ${c.dur.toFixed(2)}s long (min ${MIN_SECONDS}s)`);
    if (!(c.meanDb >= MIN_MEAN_DB)) out.push(`voice ${l.file}: mean ${c.meanDb.toFixed(1)} dB is silent (min ${MIN_MEAN_DB} dB)`);
  }
  return out;
}

/** Rendered video must carry an AAC track that is not silent. */
export function qaAudio(codecs: string[], meanDb: number | null): string[] {
  if (!codecs.includes("aac")) return [`audio codec ${codecs.join(",") || "none"} (want aac)`];
  return meanDb !== null && meanDb >= MIN_MEAN_DB - 10 ? [] : [`rendered audio is silent (mean ${meanDb ?? "?"} dB)`];
}
