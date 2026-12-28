"""
Narrates one post scene by scene: python scripts/voice.py --spec output/post-001.voice.json --out public/audio/post-001
Port of Winplaybox/Remotion scripts/narration/narrate.py (--engine auto): Kokoro -> Gemini (GEMINI_API_KEY) -> Edge, the
first engine that manages every line of the post wins (one voice per video). Lines ([{file, text}]) become 48 kHz mono
WAVs, silence-trimmed and loudness-normalised (-16 LUFS). Exits 1 if no engine can, so the post fails.
"""
import argparse, json, os, shutil, subprocess, sys, tempfile, time

p = argparse.ArgumentParser()
p.add_argument("--spec", required=True)
p.add_argument("--out", required=True)
p.add_argument("--engine", choices=["kokoro", "gemini", "edge", "auto"], default="auto")
p.add_argument("--engines", default="kokoro,gemini,edge", help="order for --engine auto")
p.add_argument("--kokoro-voice", default="hm_omega")
p.add_argument("--kokoro-speed", type=float, default=0.9)
p.add_argument("--gemini-voice", default="Charon")
p.add_argument("--gemini-style", default="")
p.add_argument("--edge-voice", default="hi-IN-MadhurNeural")
p.add_argument("--edge-rate", default="-4%")
a = p.parse_args()
ffmpeg = shutil.which("ffmpeg") or sys.exit("ffmpeg not found on PATH")
AF = "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5:LRA=11"
_kokoro = {}


def say_kokoro(text: str, raw: str) -> None:
    import numpy as np, soundfile as sf
    from kokoro import KPipeline
    lang = a.kokoro_voice[0]
    if lang not in _kokoro:
        _kokoro[lang] = KPipeline(lang_code=lang, repo_id="hexgrad/Kokoro-82M")
    parts = [np.asarray(audio, dtype=np.float32) for _, _, audio in _kokoro[lang](text, voice=a.kokoro_voice, speed=a.kokoro_speed) if audio is not None]
    if not parts:
        raise RuntimeError("kokoro produced no audio")
    sf.write(raw, np.concatenate(parts), samplerate=24000)


GEMINI_MODELS = [m for m in [os.environ.get("GEMINI_TTS_MODEL"), "gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts"] if m]


def say_gemini(text: str, raw: str) -> None:
    import base64, time, urllib.request, urllib.error, wave
    key = os.environ.get("GEMINI_API_KEY") or ""
    if not key:
        raise RuntimeError("GEMINI_API_KEY not set")
    prompt = f"{a.gemini_style.strip()}:\n{text}" if a.gemini_style.strip() else text
    body = json.dumps({"contents": [{"parts": [{"text": prompt}]}], "generationConfig": {"responseModalities": ["AUDIO"],
        "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": a.gemini_voice}}}}}).encode()
    last = None
    for model_id in GEMINI_MODELS:
        for attempt in range(3):
            req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model_id}:generateContent",
                                         data=body, headers={"Content-Type": "application/json", "x-goog-api-key": key})
            try:
                with urllib.request.urlopen(req, timeout=120) as r:
                    j = json.load(r)
                data = j["candidates"][0]["content"]["parts"][0]["inlineData"]["data"]
                with wave.open(raw, "wb") as w:  # 16-bit PCM, 24 kHz mono
                    w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(base64.b64decode(data))
                return
            except urllib.error.HTTPError as e:
                last = f"{model_id}: HTTP {e.code}"
                if e.code == 429 and attempt < 2:
                    time.sleep(20 * (attempt + 1)); continue
                break  # 404 (model gone) / 403 / quota for the day -> next model
            except (KeyError, IndexError, TimeoutError) as e:
                last = f"{model_id}: {e}"; break
    raise RuntimeError(f"gemini failed ({last})")


def say_edge(text: str, raw: str, tries: int = 5) -> None:
    """Edge drops connections now and then (close code 1006, 'closed before sending any audio'): retry with backoff."""
    for attempt in range(tries):
        with tempfile.TemporaryDirectory() as tmp:
            mp3 = os.path.join(tmp, "raw.mp3")
            try:
                subprocess.run([sys.executable, "-m", "edge_tts", "--voice", a.edge_voice, f"--rate={a.edge_rate}", "--text", text, "--write-media", mp3], check=True, timeout=90)
                subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", mp3, raw], check=True)
                return
            except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
                if attempt == tries - 1:
                    raise
                print(f"[edge] try {attempt + 1}/{tries} failed, retrying", flush=True)
                time.sleep(min(30, 2 ** (attempt + 1)))


ENGINES = {"kokoro": say_kokoro, "gemini": say_gemini, "edge": say_edge}

os.makedirs(a.out, exist_ok=True)
lines = json.load(open(a.spec, encoding="utf-8"))
todo = [s for s in lines if not os.path.exists(os.path.join(a.out, s["file"]))]
if todo:
    chain = [e.strip() for e in a.engines.split(",") if e.strip() in ENGINES] if a.engine == "auto" else [a.engine]
    for eng in chain:
        with tempfile.TemporaryDirectory() as tmp:
            try:
                for s in todo:
                    ENGINES[eng](s["text"], os.path.join(tmp, s["file"]))
            except Exception as e:  # noqa: BLE001
                print(f"[{eng}] {e} — trying the next engine")
                continue
            for s in todo:
                subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", os.path.join(tmp, s["file"]), "-af", AF, "-ar", "48000", "-ac", "1", os.path.join(a.out, s["file"])], check=True)
            with open(os.path.join(a.out, "engine.txt"), "w", encoding="utf-8") as f:
                f.write(eng)
            print(f"[{eng}] {len(todo)} line(s) -> {a.out}")
            break
    else:
        sys.exit(f"[voice] every engine failed ({', '.join(chain)})")
