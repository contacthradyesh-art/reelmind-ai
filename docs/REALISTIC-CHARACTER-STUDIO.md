# Realistic Character Studio

## What changed
- Added a dedicated preview panel for characters in Realistic mode.
- Reuses the existing scene renderer so the preview and exported scenes use the same artwork path.
- Added mood preview and a mouth-motion test.
- Added saved artwork framing controls: scale, horizontal/vertical offset, mouth horizontal/vertical alignment, and mouth movement strength.
- Settings live on the character record and are retained by the existing project save/backup flow.
- Cartoon and procedural Three.js Real 3D modes remain separate and unchanged.

## Rendering limits
Realistic mode is an image-based sprite workflow. It can switch between uploaded mood-specific artwork, add subtle breathing/blink motion, and draw an audio-envelope-driven mouth overlay. It is not a deformable 3D mesh, skeletal body rig, or phoneme/viseme-accurate lip-sync system. A true realistic 3D rig would need a rigged model/animation asset pipeline or a dedicated animation provider.

## Manual verification
1. In 2D Shorts Studio, select a character and choose Realistic mode.
2. Upload or generate transparent full-body artwork.
3. Confirm the Realistic Character Studio preview appears.
4. Change mood and test mouth movement.
5. Adjust horizontal/vertical framing and mouth alignment.
6. Refresh/reopen the project and confirm the adjustments persist.
7. Add the character to a scene and export a short video; compare the scene render with the studio preview.
8. Switch to Cartoon and Real 3D and confirm those modes still open normally.
9. Repeat on Android Chrome and desktop Chrome/Edge.
