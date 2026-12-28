/**
 * Renders and QAs one post: npx tsx scripts/post.ts --n 5 | --date 2026-11-22.
 * Voice: every scene needs an audible clip (scripts/voice.py) or the post fails. Live mode uses this same render/QA path;
 * scripts/upload.ts uploads only after it passes.
 */
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { MASTER_VIDEO } from "@winplaybox/video-core/core";
import { storyDioramaDuration } from "@winplaybox/style-vhs-tapes";
import { CHANNEL, meta, resolve, voice } from "../src/channel";
import { dateOfPost, postNumber, slotOfPost, slotTimeISO } from "../src/schedule";
import { qaMeta, qaVideo, type Probe } from "../src/qa";
import { normalizeLoudness } from "./loudness";
import { fitScenes, qaAudio, qaVoice, voiceArgs, type Clip } from "../src/voice";

const args = process.argv.slice(2);
const arg = (k: string) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };

const mode = process.env.PUBLISH_MODE || "dry";
if (mode !== "dry" && mode !== "live") throw new Error(`PUBLISH_MODE=${mode}: expected dry or live`);

const n = arg("n") ? Number(arg("n")) : postNumber(arg("date")!, Number(arg("slot") ?? 0));
if (!Number.isInteger(n) || n < 1) throw new Error("pass --n N or --date YYYY-MM-DD --slot K");
const date = dateOfPost(n);
const slot = slotOfPost(n);
const publishAt = slotTimeISO(date, CHANNEL.slots[slot]!);
const tag = `post-${String(n).padStart(3, "0")}`;
const outDir = path.resolve("output");
fs.mkdirSync(outDir, { recursive: true });

const props = resolve(n);
const m = meta(n);
const propsFile = path.join(outDir, `${tag}.json`);
fs.writeFileSync(propsFile, JSON.stringify(props, null, 2));
fs.writeFileSync(path.join(outDir, `${tag}.meta.json`), JSON.stringify({ ...m, publishAt, channel: CHANNEL.id, n, voice: voice(n) }, null, 2));

// Voice gate: every scene must have an audible clip, or the post fails (never a silent video).
const lines = voice(n);
const audioDir = path.join("public", "audio", tag);
const specFile = path.join(outDir, `${tag}.voice.json`);
fs.writeFileSync(specFile, JSON.stringify(lines, null, 2));
const py = process.env.PYTHON || "python3";
try {
  execFileSync(py, ["scripts/voice.py", "--spec", specFile, "--out", audioDir, ...voiceArgs()], { stdio: "inherit" });
} catch { /* qaVoice reports each missing clip */ }
const meanDb = (f: string): number | null => {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", f, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" });
  const m = /mean_volume: (-?[\d.]+) dB/.exec(r.stderr ?? "");
  return m ? Number(m[1]) : null;
};
const seconds = (f: string) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim()) || 0;
const clips: Clip[] = lines.filter((l) => fs.existsSync(path.join(audioDir, l.file))).map((l) => {
  const f = path.join(audioDir, l.file);
  return { file: l.file, dur: seconds(f), meanDb: meanDb(f) ?? -Infinity };
});
const voiceProblems = qaVoice(lines, clips);
const durations = lines.map((l) => clips.find((c) => c.file === l.file)?.dur);
const scenes = props.scenes.map((s, i) => (durations[i] === undefined ? s : { ...s, audio: `audio/${tag}/${lines[i]!.file}` }));
props.scenes = fitScenes(scenes, durations);
fs.writeFileSync(propsFile, JSON.stringify(props, null, 2));
console.log(`[voice] ${clips.length}/${lines.length} clips`);
// The composition gives each voiced scene at least its clip + 0.6 s (withNarrationDurations).
const videoSeconds = storyDioramaDuration({ ...props, scenes: fitScenes(props.scenes, durations, 0.6) }) / MASTER_VIDEO.fps;

const video = path.join(outDir, `${tag}.mp4`);
execFileSync("npx", ["remotion", "render", "src/index.tsx", CHANNEL.composition, video, `--props=${propsFile}`, "--crf=23", "--log=error"], { stdio: "inherit" });
normalizeLoudness(video);

const probe = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height:format=duration", "-of", "json", video]).toString()) as Probe;
const audioCodecs = probe.streams.filter((s) => s.codec_type === "audio").map((s) => s.codec_name);
const problems = [...qaMeta(m), ...qaVideo(probe, { width: MASTER_VIDEO.width, height: MASTER_VIDEO.height, seconds: videoSeconds }), ...voiceProblems, ...qaAudio(audioCodecs, meanDb(video))];
const line = `${problems.length ? "✗" : "✓"} ${CHANNEL.id} #${n} ${date} slot ${slot} → ${publishAt} (${mode === "dry" ? "dry, not uploaded" : "live, upload follows QA"}): ${m.title}`;
console.log(line);
for (const p of problems) console.log(`  ✗ ${p}`);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n${problems.map((p) => `- ✗ ${p}\n`).join("")}`);
if (problems.length) process.exitCode = 1;
