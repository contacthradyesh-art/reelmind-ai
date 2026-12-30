import type { Bg, Character, Fx, Mood, Project } from "./types";
import { BACKGROUND_PRESETS } from "./backgrounds";
import { lyricAt } from "./lyrics";
import { drawElements, type ElementGuides } from "./elements";
import { drawCharacter3D, type Pose3D } from "./char3d";
import { drawWorld, is3DWorldSupported } from "./world3d";
import { isPhotoBackground, photoBackgroundSrc } from "./photo-backgrounds";
import { DEFAULT_CAPTION, drawCaption, type CaptionConfig, type CaptionEdit } from "./captions";

import { DIMS, setDims, type Aspect } from "./canvas";
export let VW = 1080;
export let VH = 1920;
let BASE_Y = 1620;
let LAND = false;
/** Switches the renderer between 9:16 (Shorts) and 16:9 (YouTube). Cheap; called at the start of every frame. */
export function setAspect(a?: Aspect) {
  setDims(a); VW = DIMS.w; VH = DIMS.h; LAND = DIMS.aspect === "16:9"; BASE_Y = LAND ? VH - 250 : 1620;
}
const OUT = "#15121c";

type Ctx = CanvasRenderingContext2D;

const characterArtCache = new Map<string, HTMLImageElement>();
function getCharacterArt(src: string): HTMLImageElement | null {
  const cached = characterArtCache.get(src);
  if (cached) return cached.complete && cached.naturalWidth > 0 ? cached : null;
  if (typeof Image === "undefined") return null;
  const image = new Image();
  characterArtCache.set(src, image);
  image.onload = () => {
    if (typeof window !== "undefined") window.dispatchEvent(new Event("reelmind-character-art-loaded"));
  };
  image.onerror = () => characterArtCache.delete(src);
  image.src = src;
  return null;
}

const seeded = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOutBack = (x: number) => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function sceneAt(project: Project, t: number) {
  let start = 0;
  for (let i = 0; i < project.scenes.length; i++) {
    const s = project.scenes[i];
    if (t < start + s.duration || i === project.scenes.length - 1) {
      return { scene: s, index: i, start, local: clamp(t - start, 0, s.duration) };
    }
    start += s.duration;
  }
  return null;
}
export const totalDuration = (p: Project) => p.scenes.reduce((a, s) => a + s.duration, 0);

/* ---------- backgrounds ---------- */
const PALETTE: Record<Bg, [string, string, string]> = {
  night: ["#0a0f29", "#1d2a63", "#3b2f72"],
  sunset: ["#ffb36b", "#ff5f8a", "#5a2a8a"],
  classroom: ["#efe3c8", "#e2d0a8", "#cdb98e"],
  forest: ["#0f3326", "#1d6a48", "#2e8f5e"],
  studio: ["#140f2b", "#33176a", "#6d28d9"],
  city: ["#0b1220", "#1b2a44", "#2c3e63"],
};

function drawBg(ctx: Ctx, bg: Bg, t: number, pan: number) {
  const [a, b, c] = PALETTE[bg];
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, a); g.addColorStop(0.55, b); g.addColorStop(1, c);
  ctx.fillStyle = g;
  ctx.fillRect(-200, -200, VW + 400, VH + 400);

  const hills = (y: number, amp: number, color: string, speed: number, f: number) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(-200, VH);
    for (let x = -200; x <= VW + 200; x += 40) ctx.lineTo(x, y + Math.sin((x + pan * speed) / f) * amp);
    ctx.lineTo(VW + 200, VH); ctx.closePath(); ctx.fill();
  };

  if (bg === "night") {
    ctx.fillStyle = "#e8efff"; ctx.beginPath(); ctx.arc(820 - pan * 0.1, 330, 95, 0, 7); ctx.fill();
    ctx.fillStyle = b; ctx.beginPath(); ctx.arc(860 - pan * 0.1, 305, 82, 0, 7); ctx.fill();
    hills(1000, 60, "#101a3d", 0.3, 170); hills(1100, 50, "#0b1230", 0.6, 120);
  } else if (bg === "sunset") {
    ctx.fillStyle = "#fff1b8"; ctx.beginPath(); ctx.arc(540, 880 + Math.sin(t) * 4, 190, 0, 7); ctx.fill();
    for (let i = 0; i < 4; i++) {
      const x = ((i * 330 + t * 14 - pan * 0.2) % (VW + 500)) - 250, y = 280 + i * 130;
      ctx.fillStyle = "rgba(255,255,255,.35)";
      for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(x + k * 60, y + (k % 2) * 14, 90, 40, 0, 0, 7); ctx.fill(); }
    }
    hills(1050, 70, "#7a2c78", 0.3, 200); hills(1150, 50, "#4b1d63", 0.6, 140);
  } else if (bg === "classroom") {
    ctx.fillStyle = "#2f5d4a"; ctx.beginPath(); ctx.roundRect(110 - pan * 0.1, 220, 860, 460, 18); ctx.fill();
    ctx.strokeStyle = "#8a6b3f"; ctx.lineWidth = 16; ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.font = "bold 64px Poppins, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("E = mc²   2 + 2 = 4", 540 - pan * 0.1, 470); ctx.textAlign = "left";
    ctx.fillStyle = "#cfe8ff"; ctx.beginPath(); ctx.roundRect(780 - pan * 0.3, 760, 220, 260, 10); ctx.fill();
    ctx.strokeStyle = "#8a6b3f"; ctx.lineWidth = 12; ctx.stroke();
    ctx.fillStyle = "#a47c4a"; ctx.fillRect(-200, 1160, VW + 400, 220);
  } else if (bg === "forest") {
    for (let layer = 0; layer < 3; layer++) {
      const col = ["#0d3a28", "#12503a", "#1a6b4a"][layer], sp = [0.2, 0.45, 0.8][layer];
      ctx.fillStyle = col;
      for (let i = -2; i < 9; i++) {
        const x = i * 170 + layer * 55 - pan * sp, base = 1180 + layer * 40, h = 520 - layer * 90;
        ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x + 90, base - h); ctx.lineTo(x + 180, base); ctx.closePath(); ctx.fill();
      }
    }
    for (let i = 0; i < 12; i++) {
      const x = (seeded(i) * VW + Math.sin(t * 0.8 + i) * 40), y = 500 + seeded(i + 40) * 600;
      ctx.fillStyle = `rgba(255,255,160,${0.3 + 0.4 * Math.abs(Math.sin(t * 2 + i))})`;
      ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
    }
  } else if (bg === "studio") {
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = `rgba(167,139,250,${0.5 - i * 0.1})`; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(540, 700, 260 + i * 110 + Math.sin(t * 1.5 + i) * 10, 0, 7); ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,255,255,.06)";
    for (let i = 0; i < 8; i++) ctx.fillRect(i * 150 - pan * 0.3, 0, 60, VH);
  } else {
    for (let layer = 0; layer < 2; layer++) {
      const sp = layer ? 0.7 : 0.35;
      for (let i = -1; i < 9; i++) {
        const w = 150 + seeded(i + layer * 9) * 90, h = 380 + seeded(i + 3 + layer * 5) * 420;
        const x = i * 160 - pan * sp, base = 1250;
        ctx.fillStyle = layer ? "#0e1627" : "#16233b"; ctx.fillRect(x, base - h, w, h);
        for (let wy = base - h + 30; wy < base - 40; wy += 52) for (let wx = x + 20; wx < x + w - 30; wx += 44) {
          if (seeded(wx * 0.13 + wy * 0.07 + layer) > 0.55) { ctx.fillStyle = "rgba(255,214,102,.8)"; ctx.fillRect(wx, wy, 20, 28); }
        }
      }
    }
  }
}

const photoBgCache = new Map<string, HTMLImageElement>();
function getPhotoBg(src: string): HTMLImageElement | null {
  const cached = photoBgCache.get(src);
  if (cached) return cached.complete && cached.naturalWidth > 0 ? cached : null;
  if (typeof Image === "undefined") return null;
  const image = new Image();
  photoBgCache.set(src, image);
  image.onload = () => { if (typeof window !== "undefined") window.dispatchEvent(new Event("reelmind-character-art-loaded")); };
  image.onerror = () => photoBgCache.delete(src);
  image.src = src;
  return null;
}

/** Load every photo background used by the project so exports never start with a blank frame. */
export async function preloadPhotoBackgrounds(project: Project): Promise<void> {
  if (typeof Image === "undefined") return;
  const ids = Array.from(new Set(project.scenes.map((s) => s.backgroundPresetId).filter((id): id is string => isPhotoBackground(id))));
  await Promise.all(ids.map((id) => new Promise<void>((resolve) => {
    const src = photoBackgroundSrc(id);
    const existing = photoBgCache.get(src);
    if (existing?.complete && existing.naturalWidth > 0) return resolve();
    const image = existing ?? new Image();
    photoBgCache.set(src, image);
    image.onload = () => resolve(); image.onerror = () => { photoBgCache.delete(src); resolve(); };
    if (!existing) image.src = src;
  })));
}

// Photo backgrounds get a slow, looping drift so a still image feels like moving video.
function drawPhotoBg(ctx: Ctx, presetId: string, t: number): boolean {
  const img = getPhotoBg(photoBackgroundSrc(presetId));
  if (!img) {
    const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, "#0b0a12"); g.addColorStop(1, "#1b1730");
    ctx.fillStyle = g; ctx.fillRect(-200, -200, VW + 400, VH + 400);
    return true;
  }
  const s = 1.14 + Math.sin(t * 0.35) * 0.02;
  const dx = Math.sin(t * 0.27) * 34, dy = Math.cos(t * 0.21) * 46;
  const cover = Math.max(VW / img.naturalWidth, VH / img.naturalHeight) * s, w = img.naturalWidth * cover, h = img.naturalHeight * cover;
  ctx.drawImage(img, (VW - w) / 2 + dx, (VH - h) / 2 + dy, w, h);
  return true;
}

function drawPresetBg(ctx: Ctx, presetId: string, t: number, pan: number) {
  const preset = BACKGROUND_PRESETS.find((item) => item.id === presetId);
  if (!preset) return false;
  const [top, mid, floor] = preset.colors;
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, top); g.addColorStop(.62, mid); g.addColorStop(1, floor);
  ctx.fillStyle = g; ctx.fillRect(-200, -200, VW + 400, VH + 400);
  const cat = preset.category;
  // Layered silhouettes give every curated preset a distinct, scene-like composition.
  if (/Nature|Weather|Travel/.test(cat)) {
    ctx.fillStyle = "rgba(5,20,24,.24)";
    for (let i=0;i<9;i++) { const x=i*150-100-pan*.22, h=220+(i*83)%390; ctx.beginPath(); ctx.moveTo(x,1320); ctx.lineTo(x+95,1320-h); ctx.lineTo(x+190,1320); ctx.fill(); }
    ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.fillRect(0,1160,VW,10);
  } else if (/City|Education|Work|Entertainment|Food|Sports|Historical|Indian Culture/.test(cat)) {
    for(let i=0;i<8;i++){const x=i*155-60-pan*.25,w=110+(i%3)*22,h=300+(i*71)%470;ctx.fillStyle=i%2?"rgba(8,15,30,.32)":"rgba(255,255,255,.12)";ctx.fillRect(x,1260-h,w,h);ctx.fillStyle="rgba(255,226,160,.5)";for(let wy=1260-h+30;wy<1220;wy+=62)for(let wx=x+18;wx<x+w-12;wx+=34)ctx.fillRect(wx,wy,14,22);}
    ctx.fillStyle="rgba(10,12,24,.2)";ctx.fillRect(0,1260,VW,660);
  } else if (/Fantasy|Sci-Fi/.test(cat)) {
    for(let i=0;i<6;i++){ctx.strokeStyle=`rgba(255,255,255,${.13+i*.025})`;ctx.lineWidth=7;ctx.beginPath();ctx.arc(540,650,170+i*95+Math.sin(t+i)*8,0,Math.PI*2);ctx.stroke();}
    ctx.fillStyle="rgba(255,255,255,.14)";for(let i=0;i<22;i++){const x=(i*173)%VW,y=180+((i*293)%900);ctx.beginPath();ctx.arc(x,y,3+(i%4),0,7);ctx.fill();}
  } else {
    ctx.fillStyle="rgba(255,255,255,.10)";for(let i=0;i<5;i++){ctx.beginPath();ctx.roundRect(90+i*190-pan*.1,240+i%2*80,130,700,28);ctx.fill();}
    ctx.strokeStyle="rgba(255,255,255,.22)";ctx.lineWidth=5;ctx.strokeRect(70,160,VW-140,1450);
  }
  ctx.fillStyle="rgba(0,0,0,.12)";ctx.fillRect(0,1500,VW,420);
  return true;
}

function drawSeat(ctx: Ctx, type: NonNullable<Project["scenes"][number]["seat"]>, x: number, y: number, scale: number) {
  if(type==="none") return;
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  ctx.fillStyle="rgba(0,0,0,.25)";ctx.beginPath();ctx.ellipse(0,55,245,30,0,0,7);ctx.fill();
  const wood="#70452d",dark="#3d281f",cushion="#a86a70";
  if(type==="chair"||type==="sofa"){
    ctx.fillStyle=dark;ctx.fillRect(-150,-280,300,245);ctx.fillRect(-165,-70,28,150);ctx.fillRect(137,-70,28,150);
    ctx.fillStyle=type==="sofa"?cushion:wood;ctx.beginPath();ctx.roundRect(-175,-100,350,75,22);ctx.fill();
    ctx.fillStyle=dark;ctx.fillRect(-145,-28,24,105);ctx.fillRect(121,-28,24,105);
    if(type==="sofa"){ctx.fillStyle=cushion;ctx.beginPath();ctx.roundRect(-158,-250,316,150,24);ctx.fill();}
  } else {
    ctx.fillStyle=dark;ctx.fillRect(-260,-115,520,42);ctx.fillRect(-235,-73,24,145);ctx.fillRect(211,-73,24,145);
    ctx.fillStyle=wood;ctx.fillRect(-260,-135,520,30);
    ctx.fillStyle=dark;ctx.fillRect(-250,-270,24,160);ctx.fillRect(226,-270,24,160);ctx.fillRect(-250,-270,500,28);
  }
  ctx.restore();
}

/* ---------- FX ---------- */
function drawFx(ctx: Ctx, fx: Fx, t: number) {
  if (fx === "none") return;
  const n = fx === "rain" ? 90 : 46;
  for (let i = 0; i < n; i++) {
    const r1 = seeded(i), r2 = seeded(i + 100), r3 = seeded(i + 200);
    if (fx === "stars") {
      ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.75 * Math.abs(Math.sin(t * (1 + r3 * 2) + i))})`;
      ctx.beginPath(); ctx.arc(r1 * VW, r2 * 900, 2 + r3 * 4, 0, 7); ctx.fill();
    } else if (fx === "petals") {
      const y = ((t * (60 + r3 * 90) + r2 * 2200) % 2100) - 100, x = r1 * VW + Math.sin(t * 1.4 + i) * 70;
      ctx.save(); ctx.translate(x, y); ctx.rotate(t + i); ctx.fillStyle = "rgba(255,170,200,.85)";
      ctx.beginPath(); ctx.ellipse(0, 0, 16, 8, 0, 0, 7); ctx.fill(); ctx.restore();
    } else if (fx === "rain") {
      const y = ((t * (900 + r3 * 500) + r2 * 2200) % 2100) - 100, x = r1 * (VW + 300) - 100 + y * 0.12;
      ctx.strokeStyle = "rgba(190,215,255,.45)"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 12, y + 44); ctx.stroke();
    } else if (fx === "sparkles") {
      const life = (t * 0.6 + r3) % 1, x = r1 * VW, y = 200 + r2 * 1000;
      const s = Math.sin(life * Math.PI) * (10 + r3 * 16);
      ctx.fillStyle = `rgba(255,236,150,${Math.sin(life * Math.PI)})`;
      ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.3, y - s * 0.3); ctx.lineTo(x + s, y); ctx.lineTo(x + s * 0.3, y + s * 0.3);
      ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.3, y + s * 0.3); ctx.lineTo(x - s, y); ctx.lineTo(x - s * 0.3, y - s * 0.3); ctx.closePath(); ctx.fill();
    } else if (fx === "snow") {
      const y = ((t * (50 + r3 * 80) + r2 * 2200) % 2100) - 100, x = r1 * VW + Math.sin(t + i) * 40;
      ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(x, y, 4 + r3 * 6, 0, 7); ctx.fill();
    }
  }
}

/* ---------- character ---------- */
function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(clamp(v + amt, 0, 255));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function fillOut(ctx: Ctx, fill: string | CanvasGradient, lw = 7) {
  ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = OUT; ctx.lineJoin = "round"; ctx.stroke();
}
function surface(ctx: Ctx, top: string, bottom: string, x1: number, y1: number, x2: number, y2: number) {
  const g = ctx.createLinearGradient(x1, y1, x2, y2);
  g.addColorStop(0, top); g.addColorStop(0.52, top); g.addColorStop(1, bottom);
  return g;
}
function softShadow(ctx: Ctx, x: number, y: number, rx: number, ry: number, color = "rgba(20,12,18,.18)") {
  ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}

export function drawCharacter(ctx: Ctx, ch: Character, x: number, y: number, scale: number, t: number, mouth: number, mood: Mood, face: 1 | -1, talking: boolean) {
  const L = ch.look;
  const pose = ch.defaultPose ?? "idle";
  const stride = pose === "running" ? 1.45 : pose === "walking" ? 0.72 : pose === "dancing" ? 1.05 : 0;
  const jump = pose === "jumping" ? Math.abs(Math.sin(t * 3.2)) * 72 : 0;
  const locomotion = pose === "walking" || pose === "running" || pose === "dancing";
  const motionRate = pose === "running" ? 10 : pose === "dancing" ? 4.2 : 5.2;
  const motionStrength = pose === "running" ? 1.45 : pose === "dancing" ? 1.05 : pose === "walking" ? 0.72 : 0;
  const cycle = Math.sin(t * motionRate);
  const bob = Math.sin(t * 2.2) * 5 + (talking ? Math.abs(Math.sin(t * 9)) * 4 : 0) - jump
    + (locomotion ? Math.abs(cycle) * (pose === "running" ? 13 : pose === "dancing" ? 9 : 5) : 0);
  const torsoSway = pose === "dancing" ? Math.sin(t * 4.2) * 0.055 : locomotion ? cycle * 0.018 : talking ? Math.sin(t * 3.4) * 0.012 : 0;
  ctx.save();
  ctx.translate(x, y); ctx.scale(scale * face, scale);
  ctx.rotate(Math.sin(t * 1.3) * 0.015 + torsoSway + (talking ? Math.sin(t * 4) * 0.02 : 0));

  // Premium image-based character mode: transparent character artwork replaces the vector rig.
  // Mood-specific artwork can be supplied for consistent expression changes across scenes.
  const premiumArt = ch.artworkExpressions?.[mood] || ch.artwork;
  const artworkTransform = ch.artworkTransform ?? {};
  if (premiumArt) {
    const image = getCharacterArt(premiumArt);
    if (image) {
       // Subtle photo-sprite motion: gentle breathing and head/shoulder sway.
       // This keeps uploaded artwork natural without distorting facial identity.
       const breath = Math.sin(t * 2.1) * 2.2;
       const sway = Math.sin(t * 0.85) * 0.006 + (talking ? Math.sin(t * 3.1) * 0.004 : 0);
       const headNod = Math.sin(t * (talking ? 2.8 : 1.15)) * (talking ? 1.7 : 0.8);
       ctx.save();
       ctx.translate(Math.sin(t * 1.7) * 1.8 + (artworkTransform.x ?? 0), breath + headNod + (artworkTransform.y ?? 0));
       ctx.scale(artworkTransform.scale ?? 1, artworkTransform.scale ?? 1);
       ctx.rotate(sway);
      ctx.drawImage(image, -260, -710, 520, 790);
      // Natural periodic blink overlay for uploaded portrait artwork.
      // A short eyelid stroke is drawn over the eye line; the source image stays unchanged.
      const blinkPhase = ((t + 0.37) % 4.15);
      const blink = blinkPhase < 0.16 ? Math.sin((blinkPhase / 0.16) * Math.PI) : 0;
      if (blink > 0.02) {
        ctx.save();
        ctx.globalAlpha = blink * 0.92;
        ctx.strokeStyle = "#3b2825";
        ctx.lineWidth = 7;
        ctx.lineCap = "round";
        for (const eyeX of [-57, 57]) {
          ctx.beginPath();
          ctx.moveTo(eyeX - 21, -493);
          ctx.quadraticCurveTo(eyeX, -480, eyeX + 21, -493);
          ctx.stroke();
        }
        ctx.restore();
      }
      // Subtle gaze and expression overlays for portrait artwork.
      // Coordinates are approximate defaults; uploaded portraits with different framing may need calibration.
      const gazeX = Math.sin(t * 0.72) * 3.2;
      const gazeY = Math.sin(t * 0.48 + 0.8) * 1.8;
      if (mood !== "surprised") {
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = "#241a18";
        for (const eyeX of [-57, 57]) {
          ctx.beginPath();
          ctx.arc(eyeX + gazeX, -493 + gazeY, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (mood === "angry" || mood === "sad" || mood === "happy" || mood === "surprised") {
        ctx.save();
        ctx.globalAlpha = 0.58;
        ctx.strokeStyle = "#3b2825";
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        for (const eyeX of [-57, 57]) {
          ctx.beginPath();
          if (mood === "angry") {
            ctx.moveTo(eyeX - 22, -510);
            ctx.lineTo(eyeX + 20, -500);
          } else if (mood === "sad") {
            ctx.moveTo(eyeX - 20, -504);
            ctx.quadraticCurveTo(eyeX, -512, eyeX + 20, -504);
          } else if (mood === "happy") {
            ctx.moveTo(eyeX - 20, -500);
            ctx.quadraticCurveTo(eyeX, -510, eyeX + 20, -500);
          } else {
            ctx.moveTo(eyeX - 19, -510);
            ctx.quadraticCurveTo(eyeX, -516, eyeX + 19, -510);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
      // Audio-reactive mouth overlay for uploaded/generated character artwork.
      // This is envelope-driven visual lip motion, not phoneme/viseme-accurate lip sync.
      if (talking) {
        const energy = clamp((mouth - 0.035) * 3.2);
        const syllablePulse = 0.72 + 0.28 * Math.abs(Math.sin(t * 10.5));
        const opening = energy * syllablePulse * 30;
        const rounded = Math.sin(t * 4.1) > 0.35;
        const emotionScale = mood === "surprised" ? 1.18 : mood === "angry" ? 0.9 : mood === "happy" ? 1.08 : 1;
        const mouthWidth = (17 + energy * (rounded ? 3 : 13)) * emotionScale;
        const mouthHeight = (2.5 + opening) * (mood === "surprised" ? 1.22 : mood === "sad" ? 0.88 : 1);
        ctx.save();
        ctx.translate(artworkTransform.mouthX ?? 0, -318 + (artworkTransform.mouthY ?? 0));
        ctx.scale(artworkTransform.mouthScale ?? 1, artworkTransform.mouthScale ?? 1);
        // Soft lower-lip shadow gives the mouth a little depth.
        ctx.fillStyle = "rgba(48,18,28,.34)";
        ctx.beginPath(); ctx.ellipse(0, 3 + mouthHeight * .42, mouthWidth + 4, 3 + mouthHeight * .25, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#421626";
        ctx.beginPath(); ctx.ellipse(0, 0, mouthWidth, Math.max(1.5, mouthHeight), 0, 0, Math.PI * 2); ctx.fill();
        if (energy > 0.38) {
          ctx.fillStyle = "#fff0e9";
          ctx.beginPath(); ctx.ellipse(0, -mouthHeight * .42, mouthWidth * .62, Math.max(1, mouthHeight * .2), 0, Math.PI, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#df718b";
          ctx.beginPath(); ctx.ellipse(0, mouthHeight * .48, mouthWidth * .48, Math.max(1, mouthHeight * .2), 0, 0, Math.PI); ctx.fill();
        }
        ctx.restore();
      } else if (mood !== "calm") {
        // A restrained expression cue when the portrait is not speaking.
        ctx.save();
        ctx.translate(artworkTransform.mouthX ?? 0, -318 + (artworkTransform.mouthY ?? 0));
        ctx.scale(artworkTransform.mouthScale ?? 1, artworkTransform.mouthScale ?? 1);
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = "#421626";
        ctx.lineWidth = 3.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        if (mood === "happy") {
          ctx.moveTo(-15, 0);
          ctx.quadraticCurveTo(0, 9, 15, 0);
        } else if (mood === "sad") {
          ctx.moveTo(-15, 4);
          ctx.quadraticCurveTo(0, -4, 15, 4);
        } else if (mood === "angry") {
          ctx.moveTo(-15, 3);
          ctx.lineTo(15, 3);
        } else {
          ctx.ellipse(0, 1, 7, 10, 0, 0, Math.PI * 2);
        }
        ctx.stroke();
        ctx.restore();
      }
       ctx.restore();
      ctx.restore();
      return;
    }
  }

  // Soft contact shadow grounds the character instead of the flat sticker look.
  softShadow(ctx, 0, 48, 220, 22, "rgba(0,0,0,.22)");
  // back hair
  if (L.hairStyle === "long") {
    ctx.beginPath(); ctx.roundRect(-190, -590 + bob, 380, 520, 150); fillOut(ctx, L.hair);
  }
  // Natural arms and hands are drawn behind the torso so the character has a complete silhouette.
  if (pose === "idle" || pose === "walking" || pose === "running" || pose === "dancing") {
    for (const sx of [-1, 1]) {
      ctx.save();
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      const armSwing = locomotion ? cycle * (pose === "running" ? 76 : pose === "dancing" ? 48 : 34) * -sx : talking ? Math.sin(t * 4.6 + sx) * 12 : 0;
      const handX = sx * 190 + armSwing * 0.55;
      const handY = 4 + bob + (pose === "dancing" ? Math.abs(Math.sin(t * 4.2 + sx)) * -30 : 0);
      const elbowX = sx * 218 + armSwing * 0.3;
      const elbowY = -92 + bob + (pose === "running" ? -Math.abs(cycle) * 22 : 0);
      ctx.strokeStyle = shade(L.skin, -24); ctx.lineWidth = 48;
      ctx.beginPath(); ctx.moveTo(sx * 155, -205 + bob); ctx.quadraticCurveTo(elbowX, elbowY, handX, handY); ctx.stroke();
      ctx.strokeStyle = L.skin; ctx.lineWidth = 37;
      ctx.beginPath(); ctx.moveTo(sx * 155, -205 + bob); ctx.quadraticCurveTo(elbowX, elbowY, handX, handY); ctx.stroke();
      ctx.fillStyle = surface(ctx, shade(L.skin, 20), shade(L.skin, -22), handX - 20, handY - 16, handX + 20, handY + 18);
      ctx.beginPath(); ctx.ellipse(handX, handY + 11, 24, 31, sx * .12, 0, 7); ctx.fill();
      ctx.strokeStyle = shade(L.skin, -35); ctx.lineWidth = 3;
      for (let finger = 0; finger < 3; finger++) {
        ctx.beginPath(); ctx.moveTo(sx * (178 + finger * 8), 22); ctx.quadraticCurveTo(sx * (174 + finger * 9), 37, sx * (181 + finger * 8), 42); ctx.stroke();
      }
      ctx.restore();
    }
  }
  // Seated arms rest naturally on the lap instead of disappearing in the seated pose.
  if (pose === "sitting") {
    ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const sx of [-1, 1]) {
      ctx.strokeStyle = shade(L.skin, -18); ctx.lineWidth = 38;
      ctx.beginPath(); ctx.moveTo(sx * 150, -190 + bob); ctx.quadraticCurveTo(sx * 185, -90 + bob, sx * 85, 5 + bob); ctx.stroke();
      ctx.strokeStyle = L.skin; ctx.lineWidth = 29;
      ctx.beginPath(); ctx.moveTo(sx * 150, -190 + bob); ctx.quadraticCurveTo(sx * 178, -90 + bob, sx * 85, 5 + bob); ctx.stroke();
        ctx.fillStyle = L.skin; ctx.beginPath(); ctx.ellipse(sx * 82, 8 + bob, 22, 17, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  // pose-specific arm gestures
  if (pose === "hands-hips") { ctx.strokeStyle = shade(L.skin,-12); ctx.lineWidth=34; ctx.lineCap="round"; for(const sx of [-1,1]) { ctx.beginPath(); ctx.moveTo(sx*145,-185+bob); ctx.quadraticCurveTo(sx*245,-95+bob,sx*125,-45+bob); ctx.stroke(); } }
  else if (ch.defaultPose === "explaining" || ch.defaultPose === "expressive") { ctx.strokeStyle=shade(L.skin,-12); ctx.lineWidth=34; ctx.lineCap="round"; ctx.beginPath(); ctx.moveTo(145,-190+bob); ctx.quadraticCurveTo(235,-280+bob,245,-355+bob); ctx.stroke(); ctx.fillStyle=L.skin; ctx.beginPath(); ctx.arc(245,-355+bob,23,0,7); ctx.fill(); }
  else if (ch.defaultPose === "thinking") { ctx.strokeStyle=shade(L.skin,-12); ctx.lineWidth=32; ctx.lineCap="round"; ctx.beginPath(); ctx.moveTo(145,-185+bob); ctx.quadraticCurveTo(185,-300+bob,85,-330+bob); ctx.stroke(); }
  else if (ch.defaultPose === "shocked") { ctx.strokeStyle=shade(L.skin,-12); ctx.lineWidth=32; ctx.lineCap="round"; for(const sx of [-1,1]) { ctx.beginPath(); ctx.moveTo(sx*145,-180+bob); ctx.lineTo(sx*205,-360+bob); ctx.stroke(); } }
  else if (pose === "waving") { ctx.strokeStyle=shade(L.skin,-12); ctx.lineWidth=34; ctx.lineCap="round"; ctx.beginPath(); ctx.moveTo(145,-190+bob); ctx.quadraticCurveTo(220,-300+bob,205+Math.sin(t*8)*22,-425+bob); ctx.stroke(); ctx.fillStyle=L.skin; ctx.beginPath(); ctx.ellipse(205+Math.sin(t*8)*22,-438+bob,25,31,-.2,0,7); ctx.fill(); }
  // Procedural 2D bone rig: articulated legs, knees and feet animate from the selected motion profile.
  const legSwing = Math.sin(t * motionRate) * (motionStrength ? 48 * motionStrength : 0);
  for (const sx of [-1, 1]) {
    const hipX = sx * 72, kneeX = sx * (pose === "sitting" ? 128 : 76) + legSwing * (sx > 0 ? 1 : -1) * .55;
    const kneeY = pose === "sitting" ? 170 : 190 + Math.abs(legSwing) * .12;
    const ankleX = sx * 88 + legSwing * (sx > 0 ? 1 : -1);
    const ankleY = pose === "sitting" ? 260 : 355 - Math.abs(legSwing) * .25;
    ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = shade(L.outfit,-48); ctx.lineWidth = 66;
    ctx.beginPath(); ctx.moveTo(hipX,35+bob); ctx.quadraticCurveTo(hipX+sx*12,kneeY*.55+bob,kneeX,kneeY+bob); ctx.lineTo(ankleX,ankleY+bob); ctx.stroke();
    ctx.strokeStyle = surface(ctx,shade(L.outfit,18),shade(L.outfit,-24),hipX,35+bob,ankleX,ankleY+bob); ctx.lineWidth = 54;
    ctx.beginPath(); ctx.moveTo(hipX,35+bob); ctx.quadraticCurveTo(hipX+sx*12,kneeY*.55+bob,kneeX,kneeY+bob); ctx.lineTo(ankleX,ankleY+bob); ctx.stroke();
    ctx.fillStyle = "#25212b"; ctx.strokeStyle = "#100e16"; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.roundRect(ankleX-38,ankleY-8+bob,78,34,14); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.28)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ankleX-20,ankleY+2+bob); ctx.lineTo(ankleX+18,ankleY+2+bob); ctx.stroke();
    ctx.restore();
  }
  // torso
  ctx.beginPath();
  ctx.moveTo(-210, 60); ctx.lineTo(-190, -170 + bob);
  ctx.quadraticCurveTo(-170, -260 + bob, -70, -265 + bob);
  ctx.lineTo(70, -265 + bob);
  ctx.quadraticCurveTo(170, -260 + bob, 190, -170 + bob);
  ctx.lineTo(210, 60); ctx.closePath(); fillOut(ctx, surface(ctx, shade(L.outfit, 24), shade(L.outfit, -38), -190, -270 + bob, 190, 70), 8);
  if (L.outfitStyle === "jacket" || L.outfitStyle === "uniform" || L.outfitStyle === "armor") { ctx.strokeStyle=shade(L.outfit,-35); ctx.lineWidth=12; ctx.beginPath(); ctx.moveTo(0,-250+bob); ctx.lineTo(0,55); ctx.stroke(); ctx.fillStyle=L.accent; ctx.beginPath(); ctx.moveTo(-72,-250+bob); ctx.lineTo(-12,-205+bob); ctx.lineTo(-42,-165+bob); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(72,-250+bob); ctx.lineTo(12,-205+bob); ctx.lineTo(42,-165+bob); ctx.closePath(); ctx.fill(); }
  if (L.outfitStyle === "traditional" || L.outfitStyle === "dress") { ctx.fillStyle=L.accent; ctx.beginPath(); ctx.moveTo(-175,-160+bob); ctx.lineTo(175,-160+bob); ctx.lineTo(215,60); ctx.lineTo(-215,60); ctx.closePath(); ctx.fill(); }
  // Fabric folds and subtle seam lines add depth without changing the selected outfit.
  ctx.save(); ctx.globalAlpha = .18; ctx.strokeStyle = shade(L.outfit, -65); ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-145,-105+bob); ctx.quadraticCurveTo(-105,-55+bob,-125,8); ctx.moveTo(142,-120+bob); ctx.quadraticCurveTo(112,-48+bob,135,12); ctx.moveTo(-65,-228+bob); ctx.quadraticCurveTo(-35,-185+bob,-50,-145+bob); ctx.moveTo(55,-225+bob); ctx.quadraticCurveTo(30,-185+bob,52,-150+bob); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = L.accent; ctx.lineWidth = 12; ctx.beginPath();
  ctx.moveTo(-70, -262 + bob); ctx.quadraticCurveTo(0, -190 + bob, 70, -262 + bob); ctx.stroke();
  // neck
  ctx.beginPath(); ctx.roundRect(-45, -330 + bob, 90, 90, 22); fillOut(ctx, surface(ctx, shade(L.skin, 12), shade(L.skin, -38), -45, -330 + bob, 45, -240 + bob), 6);
  // ears
  for (const sx of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(sx * 152, -415 + bob, 26, 36, 0, 0, 7); fillOut(ctx, surface(ctx, shade(L.skin, 12), shade(L.skin, -30), sx*140, -450+bob, sx*165, -380+bob), 6);
    ctx.fillStyle = "rgba(111,65,48,.22)"; ctx.beginPath(); ctx.ellipse(sx*157,-415+bob,11,20,sx*.12,0,7); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(sx*151,-422+bob,9,-1.2,1.2); ctx.stroke();
  }
  // head
  ctx.beginPath(); ctx.ellipse(0, -420 + bob, 150, 165, 0, 0, 7); fillOut(ctx, surface(ctx, shade(L.skin, 25), shade(L.skin, -28), -110, -585 + bob, 115, -245 + bob), 8);
  // Soft cheek and jaw gradients create a rounded, softly lit face.
  const faceGlow = ctx.createRadialGradient(-48,-505+bob,12,0,-420+bob,190);
  faceGlow.addColorStop(0,"rgba(255,255,255,.24)"); faceGlow.addColorStop(.62,"rgba(255,255,255,.04)"); faceGlow.addColorStop(1,"rgba(74,39,31,.18)");
  ctx.fillStyle = faceGlow; ctx.beginPath(); ctx.ellipse(0,-420+bob,147,162,0,0,7); ctx.fill();
  ctx.fillStyle = "rgba(115,65,48,.10)"; ctx.beginPath(); ctx.ellipse(-125,-405+bob,18,82,-.12,0,7); ctx.ellipse(125,-405+bob,18,82,.12,0,7); ctx.fill();
  // hair front
  if (ch.kind === "cat" || ch.kind === "dog") {
    ctx.fillStyle = L.hair; ctx.strokeStyle = OUT; ctx.lineWidth = 7;
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      if (ch.kind === "cat") { ctx.moveTo(sx*78,-535+bob); ctx.lineTo(sx*118,-655+bob); ctx.lineTo(sx*28,-568+bob); }
      else { ctx.ellipse(sx*145,-500+bob,42,78,sx*0.25,0,7); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
    const hy = -420 + bob;
  if (L.hairStyle === "short" || L.hairStyle === "long" || L.hairStyle === "bun") {
    if (L.hairStyle === "bun") { ctx.beginPath(); ctx.arc(0, hy - 175, 52, 0, 7); fillOut(ctx, L.hair); }
    ctx.beginPath(); ctx.moveTo(-152, hy - 20);
    ctx.bezierCurveTo(-165, hy - 190, 165, hy - 190, 152, hy - 20);
    ctx.bezierCurveTo(120, hy - 95, 60, hy - 120, 0, hy - 85);
    ctx.bezierCurveTo(-60, hy - 130, -120, hy - 95, -152, hy - 20); ctx.closePath(); fillOut(ctx, L.hair);
  } else if (L.hairStyle === "messy") {
    ctx.beginPath(); ctx.moveTo(-155, hy - 10);
    const pts = 9;
    for (let i = 0; i <= pts; i++) {
      const a = Math.PI + (i / pts) * Math.PI, r = 165 + (i % 2 ? 48 : 0) + Math.sin(t * 2 + i) * 4;
      ctx.lineTo(Math.cos(a) * r, hy - 10 + Math.sin(a) * (r + 5));
    }
    ctx.lineTo(155, hy - 10); ctx.bezierCurveTo(120, hy - 85, -120, hy - 85, -155, hy - 10); ctx.closePath(); fillOut(ctx, L.hair);
  } else {
    ctx.beginPath(); ctx.moveTo(-155, hy - 40); ctx.bezierCurveTo(-160, hy - 200, 160, hy - 200, 155, hy - 40);
    ctx.lineTo(-155, hy - 40); ctx.closePath(); fillOut(ctx, L.accent);
    ctx.beginPath(); ctx.roundRect(-30, hy - 60, 230, 28, 14); fillOut(ctx, shade(L.accent, -35));
  }
  if (L.accessory === "headband") { ctx.strokeStyle=L.accent; ctx.lineWidth=18; ctx.beginPath(); ctx.arc(0,hy-45,153,Math.PI*1.08,Math.PI*1.92); ctx.stroke(); }
  if (L.accessory === "crown" || ch.kind === "royal") { ctx.fillStyle="#facc15"; ctx.strokeStyle=OUT; ctx.lineWidth=6; ctx.beginPath(); ctx.moveTo(-72,hy-145); ctx.lineTo(-52,hy-215); ctx.lineTo(-12,hy-170); ctx.lineTo(20,hy-230); ctx.lineTo(55,hy-170); ctx.lineTo(75,hy-215); ctx.lineTo(85,hy-140); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  if (L.accessory === "mask") { ctx.fillStyle="#a5f3fc"; ctx.globalAlpha=.85; ctx.beginPath(); ctx.roundRect(-90,-390+bob,180,58,18); ctx.fill(); ctx.globalAlpha=1; }
  if (L.accessory === "earrings") { ctx.strokeStyle="#facc15"; ctx.lineWidth=8; for(const sx of [-1,1]) { ctx.beginPath(); ctx.arc(sx*160,-370+bob,12,0,7); ctx.stroke(); } }
  if (L.accessory === "scarf") { ctx.fillStyle=L.accent; ctx.beginPath(); ctx.moveTo(-65,-270+bob); ctx.lineTo(65,-270+bob); ctx.lineTo(45,-210+bob); ctx.lineTo(-40,-210+bob); ctx.closePath(); ctx.fill(); }
  // eyes
  const blinkT = t % 3.6, closed = blinkT < 0.13 ? Math.sin((blinkT / 0.13) * Math.PI) : 0;
  const look = Math.sin(t * 0.9) * 6;
  for (const sx of [-1, 1]) {
    const ex = sx * 58, ey = -415 + bob;
    const open = mood === "surprised" ? 1.2 : mood === "angry" ? 0.78 : mood === "sad" ? 0.85 : 1;
    ctx.beginPath(); ctx.ellipse(ex, ey, 31, 38 * open * (1 - closed * 0.95), 0, 0, 7); fillOut(ctx, "#ffffff", 5);
    if (closed < 0.6) {
      ctx.fillStyle = "#1a1320"; ctx.beginPath(); ctx.arc(ex + 8 + look, ey + 3, 17, 0, 7); ctx.fillStyle = surface(ctx, "#8b684c", "#241a18", ex, ey - 15, ex, ey + 22); ctx.fill();
      ctx.fillStyle = "#100d12"; ctx.beginPath(); ctx.arc(ex + 9 + look, ey + 4, 9, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.96)"; ctx.beginPath(); ctx.arc(ex + 14 + look, ey - 6, 6, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.arc(ex - 1 + look, ey + 13, 2.5, 0, 7); ctx.fill();
    }
    // Soft upper eyelid and a tiny lower-lid highlight make the eyes less icon-like.
    ctx.strokeStyle = "rgba(72,43,37,.55)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(ex,ey,31,38*open*(1-closed*.95),0,Math.PI*1.08,Math.PI*1.92); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ex,ey+8,24,.18,Math.PI-.18); ctx.stroke();
    // brows
    const inner = mood === "angry" ? 16 : mood === "sad" ? -16 : 0, lift = mood === "surprised" ? -22 : mood === "happy" ? -8 : 0;
    ctx.strokeStyle = OUT; ctx.lineWidth = 9; ctx.lineCap = "round"; ctx.beginPath();
    ctx.moveTo(ex - sx * 36, ey - 62 + lift + inner);
    ctx.lineTo(ex + sx * 34, ey - 62 + lift - inner); ctx.stroke();
  }
  if (L.glasses) {
    ctx.strokeStyle = "#0f0f14"; ctx.lineWidth = 8;
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 58, -415 + bob, 48, 48, 0, 0, 7); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-12, -420 + bob); ctx.lineTo(12, -420 + bob); ctx.stroke();
  }
  if (["grandfather","farmer","police","villain"].includes(ch.kind ?? "")) {
    ctx.fillStyle = ch.kind === "villain" ? "#21131f" : "#5b4639";
    ctx.beginPath(); ctx.ellipse(-25,-316+bob,28,12,0.15,0,7); ctx.ellipse(25,-316+bob,28,12,-0.15,0,7); ctx.fill();
  }
  if (ch.kind === "doctor") {
    ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(-85,-255+bob); ctx.quadraticCurveTo(-125,-110+bob,0,-120+bob); ctx.quadraticCurveTo(125,-110+bob,85,-255+bob); ctx.stroke();
  }
  if (ch.kind === "teacher" || ch.kind === "business" || ch.kind === "royal") {
    ctx.fillStyle = ch.kind === "royal" ? "#facc15" : "#f8fafc";
    ctx.beginPath(); ctx.moveTo(-24,-255+bob); ctx.lineTo(0,-190+bob); ctx.lineTo(24,-255+bob); ctx.closePath(); ctx.fill();
  }
  if (ch.kind === "robot") {
    ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(0,-590+bob); ctx.lineTo(0,-625+bob); ctx.stroke();
    ctx.fillStyle = "#22d3ee"; ctx.beginPath(); ctx.arc(0,-635+bob,13,0,7); ctx.fill();
  }
  if (ch.kind === "astronaut") {
    ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 16; ctx.beginPath(); ctx.ellipse(0,-420+bob,177,194,0,0,7); ctx.stroke();
  }
  // Hair sheen: thin curved strands make the hairstyle feel less like a flat block.
  if (L.hairStyle !== "cap") {
    ctx.save(); ctx.globalAlpha = .22; ctx.strokeStyle = shade(L.hair, 100); ctx.lineWidth = 7; ctx.lineCap = "round";
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-92 + k * 22, hy - 142); ctx.quadraticCurveTo(-35 + k * 18, hy - 190 - k * 3, 18 + k * 25, hy - 150); ctx.stroke(); }
    ctx.restore();
  }
  // cheeks + nose
  ctx.fillStyle = "rgba(255,120,140,.25)";
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 95, -345 + bob, 26, 15, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = "rgba(111,65,48,.16)"; ctx.beginPath(); ctx.ellipse(0,-369+bob,13,8,0,0,7); ctx.fill();
  ctx.strokeStyle = "rgba(111,65,48,.34)"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-7,-369+bob); ctx.quadraticCurveTo(0,-358+bob,8,-369+bob); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.38)"; ctx.beginPath(); ctx.ellipse(-5,-376+bob,4,2,0,0,7); ctx.fill();
  ctx.strokeStyle = shade(L.skin, -60); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, -372 + bob, 9, 0.2, Math.PI - 0.2); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.24)"; ctx.beginPath(); ctx.ellipse(-42,-500+bob,38,12,-.35,0,7); ctx.fill();
  // mouth
  const my = -318 + bob;
  if (mouth < 0.08) {
    ctx.strokeStyle = OUT; ctx.lineWidth = 8; ctx.beginPath();
    const curve = mood === "happy" ? 34 : mood === "sad" ? -22 : mood === "angry" ? -8 : mood === "surprised" ? 0 : 12;
    ctx.moveTo(-42, my); ctx.quadraticCurveTo(0, my + curve * 1.6, 42, my); ctx.stroke();
  } else {
    const rx = 28 + mouth * 22, ry = 8 + mouth * 40;
    ctx.beginPath(); ctx.ellipse(0, my + ry * 0.3, rx, ry, 0, 0, 7); fillOut(ctx, "#4a1426", 6);
    if (mouth > 0.45) { ctx.fillStyle = "#ff7a95"; ctx.beginPath(); ctx.ellipse(0, my + ry * 0.75, rx * 0.6, ry * 0.4, 0, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}

/* ---------- frame ---------- */
export type FrameOpts = { amp?: number; captions: boolean; quality: number; caption?: CaptionConfig; captionEdit?: CaptionEdit | null; noTransition?: boolean; selectedElementId?: string | null; guides?: ElementGuides };

export function renderFrame(ctx: Ctx, project: Project, t: number, opts: FrameOpts) {
  setAspect(project.aspect);
  const info = sceneAt(project, t);
  ctx.setTransform(opts.quality, 0, 0, opts.quality, 0, 0);
  ctx.clearRect(0, 0, VW, VH);
  if (!info) { ctx.fillStyle = "#0b0a12"; ctx.fillRect(0, 0, VW, VH); return; }
  const { scene, local } = info;
  const p = local / Math.max(0.1, scene.duration);
  const speaker = project.characters.find((c) => c.id === scene.speakerId) ?? project.characters[0];
  const listener = project.characters.find((c) => c.id === scene.listenerId && c.id !== speaker?.id);

  // camera (3D worlds do their own real camera moves)
  const useWorld = !!scene.set3d && is3DWorldSupported();
  const tr = scene.transition ?? "none", trOn = tr !== "none" && info.index > 0 && local < 0.6 && !opts.noTransition;
  const cam = scene.camera;
  const zoom = useWorld ? 1 : cam === "push" ? lerp(1, 1.1, p) : cam === "pull" ? lerp(1.1, 1, p) : cam === "pan" ? 1.07 : 1;
  const pan = useWorld ? 0 : cam === "pan" ? lerp(-50, 50, p) : 0;
  ctx.save();
  ctx.translate(VW / 2, VH / 2); ctx.scale(zoom, zoom); ctx.translate(-VW / 2 + (cam === "pan" ? -pan : 0), -VH / 2);
  const flatBg = () => {
    const hasPreset = scene.backgroundPresetId ? (isPhotoBackground(scene.backgroundPresetId) ? drawPhotoBg(ctx, scene.backgroundPresetId, t) : drawPresetBg(ctx, scene.backgroundPresetId, t, pan * 3)) : false;
    if (!hasPreset) drawBg(ctx, scene.bg, t, pan * 3);
  };
  if (!useWorld) flatBg();

  const entry = easeOutBack(clamp(local / 0.55));
  const talking = !!speaker && scene.text.trim().length > 0;
  const pseudo = talking ? clamp((0.5 + 0.5 * Math.sin(t * 13)) * (0.55 + 0.45 * Math.sin(t * 4.7 + 1)) * 1.1) : 0;
  const mouth = opts.amp !== undefined ? clamp(opts.amp * 3.2) : pseudo;
  const worldOk = useWorld && drawWorld(ctx, { scene, t, local, speaker, listener, mouth, talking, mood: scene.mood, entry, baseY: BASE_Y, lowCaption: LAND });
  if (useWorld && !worldOk) flatBg();
  drawFx(ctx, scene.fx, t);

  const K = LAND ? 0.74 : 1; // landscape: characters scaled to fit above the shorter caption bar
  // Real 3D cast: full-body toon-shaded models placed on the "floor" above the caption panel.
  const cast3D = (ch: Character, role: "speaker" | "listener", m: Mood, mo: number, isTalking: boolean): boolean => {
    if (ch.renderMode !== "3d") return false;
    if (worldOk) return true; // already placed inside the 3D set
    const shot = scene.shot3d ?? "medium", k = shot === "close" ? 1.4 : shot === "wide" ? 0.68 : 1;
    const moving = role === "speaker" && walking;
    const pose = moving ? "walking" : ((role === "speaker" ? scene.pose3d : scene.listenerPose3d) ?? ch.defaultPose ?? "idle") as Pose3D;
    const pair = !!listener && !!speaker, yaw = moving ? (mv === "approach" ? 0 : 82) : (pair ? (role === "speaker" ? 22 : -22) : 0) + (scene.angle3d ?? 0);
    const x = pair ? (role === "speaker" ? VW * (LAND ? 0.3 : 0.33) : VW * (LAND ? 0.68 : 0.72)) : VW / 2, K3 = LAND ? 0.6 : 1;
    const feet = BASE_Y - 40 + (shot === "close" ? 330 * K3 : 0) + (1 - (0.65 + 0.35 * entry)) * 260 * K3; // gentle rise-in, never fully hidden when paused
    return drawCharacter3D(ctx, ch, { t: role === "listener" ? t + 1.3 : t, pose, mood: m, talking: isTalking && !moving, mouth: mo, look: pair ? (role === "speaker" ? 0.7 : -0.7) : 0, yaw }, x + (role === "speaker" ? dx : 0), feet, (role === "speaker" ? 1.22 * grow : 1.04) * k * K3);
  };
  // Speaker movement, shot size and camera for characters drawn outside the 3D set (all 2D cast, or no set).
  const mv = scene.move3d ?? "stay", dur = Math.max(0.5, scene.duration);
  const shotK = (scene.shot3d === "close" ? 1.25 : scene.shot3d === "wide" ? 0.75 : 1) * (worldOk ? 0.8 : 1); // smaller inside a set so the place stays visible
  let dx = 0, grow = 1, walking = false;
  if (mv === "walk-in") { const k = clamp(local / (dur * 0.38)); dx = lerp(-VW * 0.75, 0, 1 - (1 - k) ** 3); walking = k < 1; }
  else if (mv === "walk-across") { dx = lerp(-VW * 0.22, VW * 0.22, clamp(local / dur)); walking = true; }
  else if (mv === "walk-out") { const k = clamp((local - dur * 0.55) / (dur * 0.45)); dx = VW * 0.95 * k * k; walking = k > 0 && k < 1; }
  else if (mv === "approach") { const k = clamp(local / (dur * 0.4)); grow = lerp(0.6, 1.08, 1 - (1 - k) ** 3); walking = k < 1; }
  const bob = walking ? -Math.abs(Math.sin(t * 9)) * 26 : 0;
  // Over a 3D set the set has its own camera; let the 2D characters follow it too.
  const follow = worldOk ? (cam === "push" ? lerp(1, 1.1, p) : cam === "pull" ? lerp(1.1, 1, p) : 1) : cam === "crane" ? lerp(1.12, 1, p) : cam === "orbit" ? 1.08 : 1;
  const drift = cam === "orbit" ? lerp(-60, 60, p) : worldOk && cam === "pan" ? lerp(50, -50, p) : 0;
  const lift = cam === "crane" ? lerp(90, 0, p) : 0;
  ctx.save();
  ctx.translate(VW / 2 + drift, BASE_Y + lift); ctx.scale(follow, follow); ctx.translate(-VW / 2, -BASE_Y);
  /** Draws a 2D character scaled around its feet, so shot size and walking keep it on the floor. */
  const at = (x: number, y: number, k: number, draw: () => void) => { ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y); draw(); ctx.restore(); };
  if (listener) {
    const lm: Mood = scene.mood === "sad" ? "sad" : "calm";
    if (!cast3D(listener, "listener", lm, 0, false)) at(VW * (LAND ? 0.72 : 0.79), BASE_Y, shotK, () => drawCharacter(ctx, listener, VW * (LAND ? 0.72 : 0.79), BASE_Y - (1620 - 1290) * K + (1 - entry) * 220 * K, 0.72 * K, t + 1.3, 0, scene.mood === "angry" ? "calm" : scene.mood === "sad" ? "sad" : "calm", -1, false));
  }
  if (speaker) {
    const sx = (listener ? VW * (LAND ? 0.3 : 0.36) : VW / 2) + dx;
    if (!cast3D(speaker, "speaker", scene.mood, mouth, talking)) at(sx, BASE_Y, shotK * grow, () => drawCharacter(ctx, speaker, sx, BASE_Y - (1620 - 1225) * K + (mv === "stay" ? (1 - entry) * 420 * K : 0) + bob, K, t, walking ? 0 : mouth, scene.mood, 1, talking && !walking));
  }
  ctx.restore();
  ctx.restore();

  // bottom panel
  ctx.fillStyle = "rgba(8,6,16,.97)"; ctx.fillRect(0, BASE_Y, VW, VH - BASE_Y);
  const edge = ctx.createLinearGradient(0, BASE_Y - 60, 0, BASE_Y); edge.addColorStop(0, "rgba(8,6,16,0)"); edge.addColorStop(1, "rgba(8,6,16,.97)");
  ctx.fillStyle = edge; ctx.fillRect(0, BASE_Y - 60, VW, 60);
  drawElements(ctx, scene.elements, local, opts.selectedElementId, opts.guides);
  if (opts.captions) {
    const accent = speaker?.look.accent ?? "#a855f7";
    if (project.lyrics?.length) {
      // lyric-video mode: the song's lyric line replaces the scene caption
      const ln = lyricAt(project.lyrics, t);
      if (ln) drawCaption(ctx, ln.text, (t - ln.start) / Math.max(0.1, ln.end - ln.start), accent, BASE_Y, opts.caption ?? DEFAULT_CAPTION, opts.captionEdit);
      else if (opts.captionEdit) drawCaption(ctx, "Yahan lyrics dikhengi", 0.5, accent, BASE_Y, opts.caption ?? DEFAULT_CAPTION, opts.captionEdit);
    } else drawCaption(ctx, scene.text, p, accent, BASE_Y, opts.caption ?? DEFAULT_CAPTION, opts.captionEdit);
  }
  // speaker tag
  if (speaker) {
    ctx.font = "800 38px Poppins, sans-serif"; ctx.textBaseline = "middle";
    const w = ctx.measureText(speaker.name).width + 56;
    ctx.fillStyle = speaker.look.accent; ctx.beginPath(); ctx.roundRect(60, BASE_Y - 70, w, 64, 32); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillText(speaker.name, 88, BASE_Y - 37);
  }
  // top progress + brand
  const total = totalDuration(project);
  ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(60, 70, VW - 120, 8);
  ctx.fillStyle = "#fff"; ctx.fillRect(60, 70, (VW - 120) * clamp(t / Math.max(0.1, total)), 8);
  ctx.font = "700 30px Poppins, sans-serif"; ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillText("ReelMind AI", 60, 120);
  // scene fade in/out
  // first scene opens clean (so the paused preview is never a black frame); later scenes dip softly, never fully black
  const fadeIn = info.index === 0 || tr !== "none" ? 0 : clamp(1 - local / 0.25) * 0.6;
  const fade = Math.max(fadeIn, clamp((local - (scene.duration - 0.2)) / 0.2) * 0.6);
  if (fade > 0) { ctx.fillStyle = `rgba(0,0,0,${fade})`; ctx.fillRect(0, 0, VW, VH); }
  if (trOn) applyTransition(ctx, project, t, local, tr, opts);
}

let trCanvas: HTMLCanvasElement | null = null;
/** Blends the end of the previous scene over the start of this one (fade, slide, zoom, wipe, flash). */
function applyTransition(ctx: Ctx, project: Project, t: number, local: number, kind: string, opts: FrameOpts) {
  if (!trCanvas) trCanvas = document.createElement("canvas");
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  if (trCanvas.width !== cw || trCanvas.height !== ch) { trCanvas.width = cw; trCanvas.height = ch; }
  const octx = trCanvas.getContext("2d"); if (!octx) return;
  renderFrame(octx, project, t - local - 0.02, { ...opts, noTransition: true, captionEdit: null, selectedElementId: null, guides: null });
  setAspect(project.aspect);
  const x = clamp(local / 0.6), k = x * x * (3 - 2 * x); // smoothstep
  ctx.save();
  if (kind === "fade") { ctx.globalAlpha = 1 - k; ctx.drawImage(trCanvas, 0, 0, VW, VH); }
  else if (kind === "slide") { ctx.drawImage(trCanvas, -k * VW, 0, VW, VH); }
  else if (kind === "zoom") { ctx.globalAlpha = 1 - k; ctx.translate(VW / 2, VH / 2); const z = 1 + k * 0.7; ctx.scale(z, z); ctx.translate(-VW / 2, -VH / 2); ctx.drawImage(trCanvas, 0, 0, VW, VH); }
  else if (kind === "wipe") { ctx.beginPath(); ctx.rect(k * VW, 0, VW, VH); ctx.clip(); ctx.drawImage(trCanvas, 0, 0, VW, VH); }
  else if (kind === "flash") { ctx.globalAlpha = clamp(1 - k * 2.2); ctx.drawImage(trCanvas, 0, 0, VW, VH); ctx.globalAlpha = clamp(0.9 * (1 - k * 1.4)); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, VW, VH); }
  ctx.restore();
}
