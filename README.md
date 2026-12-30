# ReelMind AI

**Imagine It. Create It. Reel It.**

ReelMind AI is a browser-based vertical video editor built with Next.js App Router, React, TypeScript, Tailwind CSS and Canvas.

## Features
- Local workspace at `/studio`: open Design Studio or 2D Shorts Studio and manage named, on-device projects.
- Design Studio at `/editor`: original, editable multi-page templates with search and categories; social, story, square, poster, portrait, landscape and presentation canvas sizes; text/photo layers, stickers, layouts, animations, music, brand kit, local project library, JSON backup/restore, PNG image export and MP4 video export.
- **2D Shorts Studio at `/shorts-studio`**: fully in-browser 2D vector animation with selectable system/browser speech voices, voice test, speech-rate and pitch controls for live preview (available voices depend on the device/browser). Built-in cartoon characters (hair styles, colours, glasses, moods, blinking, bobbing), audio-driven lip-sync, 6 animated backgrounds, rain/stars/petals/sparkles/snow FX, push/pull/pan camera, word-by-word highlighted captions, AI Hinglish script generator (Gemini via `/api/script`, with offline template fallback), browser Hindi voice preview, autosave and 720p/1080p WebM export with audio.
- **Realistic Character Studio**: image-based character preview with mood-specific artwork, animated breathing/blink and audio-envelope mouth motion; saved per-character artwork scale, position and mouth alignment/strength controls. This is a 2D artwork/sprite workflow, not a phoneme-accurate facial rig.

## Requirements
- Node.js 20.9 or newer
- npm
- Current Chrome or Edge recommended

## Getting started
```bash
npm install
npm run dev
```
Open `http://localhost:3000` or `/studio` to start in the local workspace.

## Scripts
| Command | Purpose |
| --- | --- |
| `npm run dev` | Start local development server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript without emitting files |
| `npm run build` | Create a production build |

## Personal-use storage
Named projects are stored in IndexedDB on the current device. The Shorts Studio backup includes its audio tracks. Use each studio's **Backup** control before clearing site data or changing devices. Projects saved in the retired Anime Story Studio remain available as downloadable archives or can be deleted from the workspace. The workspace and project library are browser-local only: there is no login, cloud sync, online collaboration or shared editing.

## Environment
Optional: set `GEMINI_API_KEY` (and `GEMINI_MODEL`) in Vercel project settings to enable AI script generation. Without it the studio uses built-in templates.

## Architecture
- `app/page.tsx`: landing page and studio links
- `app/editor/page.tsx`: general-purpose editor
- `app/shorts-studio/page.tsx` + `lib/shorts/*`: 2D shorts studio UI, canvas engine, script generator
- `app/api/script/route.ts`: server-side Gemini script endpoint
- `components/editor/InteractiveCanvasOverlay.tsx`: canvas interaction overlay
- `lib/editor/project-storage.ts`: classic editor persistence
- `app/globals.css`: global styles

## Export notes
Design Studio exports PNG images and MP4 video using ffmpeg.wasm. 2D Shorts Studio exports WebM using browser MediaRecorder. Mobile memory limits can affect long or high-resolution exports.

## Testing checklist
1. Open `/studio` and create or reopen a local project.
2. Search templates by category and apply one to the design.
3. Change canvas sizes and export the active design as PNG.
4. Add pages, text, photos, stickers and music; check autosave after refresh.
5. Export an MP4 test and play it outside the browser.
6. Export a Shorts Studio backup and confirm its audio tracks are included.
7. Use only owned or licensed art, voice and music.
