# ReelMind AI — Project Handoff / Poori Report
*Banayi gayi: 23 Dec 2026 · Owner: Shubh · Language: Hinglish (replies Hinglish me do)*

## 1. Ek line me
ReelMind AI ek browser-based **video maker** hai (Shorts/Reels 9:16 + YouTube 16:9). Script ya song do, backgrounds / 2D ya **real 3D characters** / captions / lyrics / voice-over lagao, aur MP4/WebM export karo. Sab browser me chalta hai, project device par save hota hai. Target: "Professor of How" jaisi Hindi explainer videos banana (script → 3D character → animation → voice → render → edit → YouTube).

## 2. Links aur access
| Cheez | Value |
|---|---|
| GitHub repo | https://github.com/contacthradyesh-art/reelmind-ai |
| Main branch (live) | `main` @ `16dc472` = Phase 1 (`b7af748`) + user ka chhota commit "Created by Shubham splash credit" |
| WIP branch (Phase 2, abhi merge nahi) | `phase2-wip` (`b7af748` par based; `main` se bina conflict merge hota hai — `git merge origin/main` ya rebase) |
| Dusre branches | Remote par aur bhi branches hain (`feat/*`, `feature/*`, `fix/*`) jo user ke dusre tools ne banaye — unhe mat chhedo |
| Deploy | Vercel, `main` se auto-deploy |
| Server env vars (Vercel me) | `GEMINI_API_KEY` (zaroori: AI script, AI voice/TTS, character design/image). Optional: `GEMINI_MODEL`, `GEMINI_TTS_MODEL`, `GEMINI_IMAGE_MODEL` |

## 3. Tech stack
Next.js 15.5 (App Router) · React 19 · TypeScript · Tailwind v4 · framer-motion · **three.js 0.188** (3D) · **@huggingface/transformers** (in-browser Whisper) · **@ffmpeg/ffmpeg** (WebM→MP4) · Canvas 2D engine (poora video ek `<canvas>` me draw hota hai, MediaRecorder se record) · Gemini API (server routes). Storage: localStorage (project JSON, caption config) + IndexedDB (audio files). Koi database/login nahi.

## 4. Routes
`/` home (intro splash + landing) · `/studio` workspace (saved projects) · `/editor` Design Studio (posters/posts, Canva-style, *purana code, mobile polish baaki*) · `/shorts-studio` **main video studio** · `/api/script` · `/api/tts` · `/api/character-design` · `/api/character-image`.

## 5. Ab tak kya-kya ho chuka hai (done)
Sab `main` par push hai (commit hash saath me), sirf Phase 2 ko chhod kar.

**A. Home page + opening animation** (`f551dae`) — animated intro splash (session me ek baar, tap-to-skip, reduced-motion respect), redesigned landing (live phone preview, stats, studio cards, features, backgrounds marquee, how-it-works, CTA), 404/error pages, app icon, OG image, manifest, global button/focus/scrollbar polish.

**B. 2D Studio polish** (`6c41d83`) — mobile overflow bug fix (grid min-width), black first-frame fix, responsive header, pinned compact preview on mobile, nicer fields/selects, `overflow-x: clip` (sticky fix).

**C. Canva-style editor** (`3b3d987`) — left **tool rail** (mobile par bottom bar), panels (Templates, Script, Backgrounds, Text, Characters, Captions, Lyrics, Audio, Export), canvas par seedha **text / emoji sticker / shape** add karo, drag-resize-rotate (snap guides), contextual toolbar, layers list, **Pages strip** (har scene ka live thumbnail, reorder/duplicate/delete), shortcuts (Delete, Ctrl+D, arrows, Esc), undo/redo.

**D. 500 backgrounds** (`1a92c1c`, `ba74cce`) — 20 categories x 25 (WebP + thumbs, `public/backgrounds`), slow drift motion, **auto-pick background per scene** (keywords + mood) + "apply to all".

**E. Ancient-history Hindi templates** (`ba74cce`) — 6 ready explainers (Indus, Vedic, Mahajanapada, Maurya, Gupta, Buddh/Jain) teacher–student, exam tips, parchment/chalkboard looks. (Facts NCERT se verify karna.)

**F. Caption studio** (`3e57b2d`) — 13 animated styles, 12 ready looks, 12 fonts (5 Hindi: Baloo 2, Hind, Kalam, Rozha One, Yatra One), colours/outline/background/shadow/spacing, **drag caption on video** with snap.

**G. Song lyrics** (`0638460`) — gaana lagao, clip range, **auto lyrics (Whisper in browser)**, paste lyrics + **Smart Sync** (loudness-dip based, tested), LRC import, line editor, tap-sync.

**H. Real 3D characters** (`ce4039f`) — procedural toon rig (three.js): 12 poses, 5 moods (face texture: blink, brows, lip-sync), 6 outfits, 5 hair styles, accessories, body sliders, **3D Studio** (orbit preview), per-scene pose/shot/angle, 3D avatars. Har 2D character ka look 3D me bhi bandta hai. WebGL na ho to 2D fallback.

**I. Phase 1** (`b7af748`) — **16:9 + 9:16** (toggle, sab auto-fit), lambi video (40 scenes tak, AI script Short 6 / Medium 16 / Long 30 scenes), **MP4 export** (H.264 agar browser de, warna WebM + ffmpeg convert button), **"Topic se poori video"** one-click pipeline (script → scenes → backgrounds → 2D/3D cast → AI Hindi voice → captions).

**J. Phase 2 (WIP, branch `phase2-wip`, page me abhi wired NAHI)** — engine ka kaam ho chuka aur visually test hua:
- `lib/shorts/world3d.ts`: 6 **3D sets** (Studio, Classroom, Living room, Lab, City street, Park), **day/evening/night**, 11 **props**, real **camera moves** (push, pull, pan, orbit, crane + wide/medium/close shot), speaker **walk-in / walk-across / walk-out / approach**, characters set ke andar render.
- `lib/shorts/engine.ts`: world integration + **transitions** (fade, slide, zoom, wipe, flash) — test grid me sab sahi dikhe.
- `lib/shorts/sfx.ts` + `components/shorts/SfxLibrary.tsx`: 10 **procedural sound effects** (whoosh, swish, pop, ding, click, sparkle, boing, applause, drum roll, thunder) — code likha, UI me abhi nahi.
- `components/shorts/WorldPanel.tsx`: "3D Set" panel (set picker thumbnails, light, camera, walk, props, transition) + rail me "🏠 3D Set" button — likha, page me render nahi hota.

## 6. Code ka naksha (key files)
```
app/shorts-studio/page.tsx     ~1300 lines, monolith: state, handlers, saare tab panels, export, auto-video pipeline
app/page.tsx, components/home/*, components/IntroSplash.tsx, components/Reveal.tsx   home page
lib/shorts/engine.ts           2D renderer + renderFrame orchestrator (VW/VH/BASE_Y module vars, setAspect, transitions)
lib/shorts/canvas.ts           DIMS (shared width/height for captions/elements)
lib/shorts/types.ts            Character, Scene, Project, SceneElement, Prop3D ...
lib/shorts/char3d.ts           3D character rig, poses, face texture, drawCharacter3D, drawBust3D
lib/shorts/world3d.ts          [WIP] 3D sets/props/lights/camera/walk  (drawWorld, drawSetThumb, autoDirect, pickSetForTopic)
lib/shorts/captions.ts         caption engine (13 styles, fonts, edit overlay)
lib/shorts/elements.ts         text/emoji/shape elements: draw, hit-test, handles
lib/shorts/lyrics.ts, transcribe.ts   lyrics sync + Whisper
lib/shorts/script.ts, auto-background.ts, history-templates.ts, photo-backgrounds.ts
lib/shorts/sfx.ts              [WIP] procedural SFX
components/shorts/*            ToolRail, PagesStrip, TemplatesPanel, ElementsPanel, ContextBar, CaptionPicker,
                               LyricsPanel, Character3DStudio, FormatToggle, ColorRow, [WIP] WorldPanel, SfxLibrary
public/backgrounds/            500 backgrounds (+thumbs)
```
**Zaroori gotchas:** (1) engine me `setAspect(project.aspect)` har `renderFrame` ke start me chalta hai; page bhi render me call karta hai. (2) `applyProject(updater, "coalesce")` history ke saath project update karta hai. (3) `Tab` type = `Tool` (ToolRail.tsx) — naya tab jodna ho to wahin add karo + page me `{tab === "x" && ...}` block. (4) 3D renderers (char3d stage + world3d) ek-ek shared WebGL context hain, canvas me drawImage hote hain. (5) `.next` purana type cache hata do agar route delete karo (`rm -rf .next`).

## 7. Run / test kaise karein
```bash
git clone https://github.com/contacthradyesh-art/reelmind-ai.git && cd reelmind-ai
git checkout phase2-wip          # Phase 2 WIP ke liye (ya main)
npm ci
npm run dev                      # http://localhost:3000
npm run typecheck && npm run lint && npm run build
```
**Headless WebGL test (Playwright Chromium):** launch args `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`; `next start` usi command/process me chalao jisme test hai; Google Fonts request block kar do (`route("**/fonts.googleapis.com/**", abort)`). Local sandbox me internet limited tha, isliye ffmpeg/Whisper/Gemini test nahi ho paye.

## 8. Jo test NAHI hua / known issues
1. **Native H.264 MP4 recording** (asli Chrome/phone par check karo) aur **WebM→MP4 ffmpeg convert** (internet se core download hota hai).
2. **Gemini** AI script / AI Hindi voice / character AI — server key chahiye; lambi (16–30 scene) script ka asli output dekhna baaki; TTS rate-limit par kuch scenes fail ho sakte hain (code ek retry karta hai).
3. **Whisper auto-lyrics** (model download) asli browser me test nahi hua.
4. **Phone par 3D performance** (WebGL) test nahi hua; 3D render har frame ke liye heavy ho sakta hai.
5. 16:9 me portrait backgrounds crop hote hain (landscape versions banane hain).
6. 3D: baalon ka fringe thoda bumpy, kuch poses (sitting/running) polish maangte hain; portrait sets me upar ceiling ka khaali hissa.
7. Caption style poore video ke liye ek hi hai (per-scene override nahi).
8. `/editor` (Design Studio) ka mobile layout polish nahi hua. Koi "upload own image/logo" feature nahi.
9. Lambi video export real-time hai (5 min video = 5 min) aur tab khula rakhna padta hai; badi file memory le sakti hai.

## 9. Ab kya-kya karna baaki hai (TODO, order me)
### Phase 2 ko pura karo (sabse pehle) — `phase2-wip` branch par
- [ ] `app/shorts-studio/page.tsx` me `WorldPanel` render karo: `{tab === "world" && <WorldPanel scene={active} index={project.scenes.findIndex(s=>s.id===active.id)} total={project.scenes.length} castIs3D={project.characters.some(c=>c.renderMode==="3d")} onScene={(p)=>patchScene(active.id,p)} onAll={(p)=>applyProject(pr=>({...pr,scenes:pr.scenes.map(s=>({...s,...p}))}))} />}` (import bhi).
- [ ] Audio tab me `AudioTab` ke baad `<SfxLibrary onPick={(f)=>void attachSfx(f)} sceneLabel={...} />` jodo.
- [ ] `TemplatesPanel` ke `AutoOpts` me `world: boolean` (sirf jab cast = 3D) + `autoVideo` me `pickSetForTopic(topic)` aur `autoDirect(scenes, set, light)` lagao (camera/transition/walk-in auto).
- [ ] Headless + asli browser me test: sab 6 sets, props, transitions, walk, PagesStrip thumbnails (world scenes), export me world sahi aa raha hai ya nahi, performance.
- [ ] Polish: portrait me ceiling/camera tilt, room window, lab floor, camera "pan" parallax, set thumbnails speed.
- [ ] lint + build pass → `main` me merge → push → Vercel deploy check.
### Phase 3
- [ ] **GLB / VRM / FBX model import** (three GLTFLoader/FBXLoader), **Mixamo** animation clips (AnimationMixer; user khud FBX download karke import kare — auto-download Adobe ToS me allowed nahi).
- [ ] **Meshy** text/image→3D (user ki API key se, server route).
- [ ] **YouTube tools**: title, description, tags, chapters, **thumbnail generator** (AI + canvas); phir seedha **upload** (YouTube Data API + Google OAuth; unverified app sirf test users ke liye — khud use ke liye theek).
- [ ] Landscape (1920x1080) backgrounds ka set; per-scene caption style; ElevenLabs optional key; uploads (own image/logo) in editor; Design Studio mobile polish; Hindi UI option.
### Quality / safety
- [ ] End-to-end test asli phone par (Android Chrome) — 3D, export, voice.
- [ ] Error boundaries/size limits for long projects; autosave quota warnings.

## 10. Agle Claude ke liye instructions (copy-paste)
1. Repo clone karo, `phase2-wip` checkout, `npm ci`, `npm run typecheck`.
2. User ki prefs: **Hinglish me jawab**, kam tokens kharch karo (video build direct banao), history videos me **saaf fluent Hindi voice-over**.
3. Pehle `git pull --rebase origin <branch>` — user dusre tools se bhi push karta hai (conflict chances).
4. Token ko kabhi repo/memory me save mat karo; push ke liye `git -c http.extraheader="Authorization: Basic $(printf 'x-access-token:%s' "$T" | base64 -w0)" push origin HEAD`. User har push ke baad token delete karta hai — naya mangna padega (fine-grained, sirf is repo par, **Contents: Read and write**, 7 din).
5. Kaam ke baad lint/typecheck/build chalao aur asli browser (Playwright) se screenshot dekho; jo test nahi hua wo saaf bata do.
6. **Better option:** Claude Code (cloud/web) me GitHub app connect karo — token paste karne ki zarurat nahi.

## Update 25 Dec 2026
Phase 2 wired: 3D Set panel, SFX library, auto-video me 3D set/camera/transitions. typecheck/lint/build + headless UI check pass. Baaki: asli phone/browser me walk, transitions, export aur performance check; phir Phase 3.

- Phase 3 shuru: Characters tab me GLB/FBX model + animation import (lib/shorts/model3d.ts, IndexedDB "reelmind-models"). Project backup me model files shaamil NAHI. Draco GLB support nahi.

- YouTube kit (Export tab): title/description/tags (/api/youtube, offline fallback), 16:9 chapters, thumbnail JPG download. Baaki: YouTube par direct upload (Google OAuth), Meshy.

## Update 26 Dec 2026
3D sets ab realistic PBR materials, environment light, fog, soft shadows; wood floor sirf classroom/living room me. typecheck/build pass, 6 sets headless check. Baaki: asli phone par performance aur export test.
