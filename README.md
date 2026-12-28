# channel-indian-horror-tapes

[@IndianHorrorTapes](https://youtube.com/@IndianHorrorTapes): one found-footage folklore Short ("TAPE #NN") a day at
21:30 IST. Rendered with the private `video-core` engine and the `style-vhs-tapes` style, at the refs pinned in
`versions.json`.

**Status: `shadow` (dry by default).** YouTube uploads are gated by `PUBLISH_MODE`; keep it `dry` until seven
consecutive shadow passes. In [Winplaybox/Remotion](https://github.com/Winplaybox/Remotion) the channel is
`autoPublish: false`.

**Only 14 tapes are written** (2026-11-18 to 2026-12-01). Later slots are not planned, and `shadow.yml` compares
nothing on those days, so the streak cannot grow until there are new tapes or `START_INDIAN_HORROR_TAPES` moves the
start date (the same repository variable Remotion reads).

Live uploads require `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `YT_TOKEN_INDIAN_HORROR_TAPES`, plus either
`YT_TOKEN_INDIAN_HORROR_TAPES_CLIENT` or `YT_CLIENT_SECRET_JSON`. Social fan-out is not done here.

| File | What |
|---|---|
| `content/` | The tapes and their Wikimedia Commons photo register, copied from Remotion (`public/commons/` holds the photos; credits are in every description and on screen) |
| `src/channel.ts` | Titles, descriptions, tags, captions, render props and narration lines for post n |
| `src/schedule.ts` | Post n ↔ date, publish time, due window |
| `src/looks.ts` | Look rotation from 2026-11-22 |
| `scripts/loudness.ts` | Audio loudness to −14 LUFS after the render (video stream untouched) |
| `src/qa.ts` | Pre-publish checks: YouTube metadata limits, codec, 1080x1920, duration |
| `src/voice.ts` + `scripts/voice.py` | Narration: Kokoro, then Gemini, then Edge (one voice per video); scenes stretch to fit; fails on a missing/silent clip |
| `tests/golden/posts.json` | What the live repo produced for posts 1-60 (`Winplaybox/Remotion@e6d70e2`) |
| `tests/golden/frames/` | 10 frames of tapes 1/5/6/8/14 rendered by the live engine |

## Workflows

| Workflow | When | Secrets | What |
|---|---|---|---|
| `ci.yml` | PR, push | none | Schedule, looks, narration and ledger tests (no private code) |
| `verify.yml` | daily, manual | `WINPLAYBOX_PRIVATE_TOKEN` | Typecheck, lint, full parity for posts 1-60 |
| `golden.yml` | weekly, manual | `WINPLAYBOX_PRIVATE_TOKEN` | Golden frames, SSIM ≥ 0.98 |
| `publish.yml` | hourly, manual | `WINPLAYBOX_PRIVATE_TOKEN`, optional `GEMINI_API_KEY`; live also needs Supabase + YouTube secrets | Dry narrates, renders and QAs tapes due in 30-90 min. Live plans 150-210 min ahead and uploads only after QA |
| `shadow.yml` | daily 20:50 IST, manual | `WINPLAYBOX_PRIVATE_TOKEN` | Today's tape vs live Remotion `main` (meta, props, narration lines and voice, 3 frames SSIM ≥ 0.98); results in `shadow.json` on the `shadow` branch |

Logs are public: the private-code steps print only pass/fail. Reproduce failures locally.

## Local

```sh
npm ci && npm run private   # packs ../video-core and ../style-vhs-tapes
npm run check               # typecheck, lint, parity 1-60
./scripts/golden.sh         # golden frames
pip install edge-tts==7.4.2 "kokoro>=0.9.4" soundfile
npx tsx scripts/post.ts --n 5
PUBLISH_MODE=dry npx tsx scripts/upload.ts --n 5
```
