/** Built-in sound effects, synthesised in the browser (no files, no licences). */
export const SFX_LIST: { id: string; label: string; icon: string }[] = [
  { id: "whoosh", label: "Whoosh", icon: "💨" }, { id: "swish", label: "Swish", icon: "🌀" }, { id: "pop", label: "Pop", icon: "🫧" },
  { id: "ding", label: "Ding", icon: "🔔" }, { id: "click", label: "Click", icon: "🖱" }, { id: "sparkle", label: "Sparkle", icon: "✨" },
  { id: "boing", label: "Boing", icon: "🪀" }, { id: "applause", label: "Applause", icon: "👏" }, { id: "drumroll", label: "Drum roll", icon: "🥁" }, { id: "thunder", label: "Thunder", icon: "⛈" },
];
const SR = 44100;

function noise(ctx: OfflineAudioContext, dur: number) {
  const b = ctx.createBuffer(1, Math.ceil(SR * dur), SR), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); s.buffer = b; return s;
}
function env(g: GainNode, t0: number, peak: number, attack: number, dur: number) { g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(peak, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); }
function tone(ctx: OfflineAudioContext, f0: number, f1: number, t0: number, dur: number, peak: number, type: OscillatorType = "sine") {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  env(g, t0, peak, 0.01, dur); o.connect(g); g.connect(ctx.destination); o.start(t0); o.stop(t0 + dur + 0.05);
}
function burst(ctx: OfflineAudioContext, t0: number, dur: number, peak: number, type: BiquadFilterType, f: number, q = 1) {
  const n = noise(ctx, dur + 0.05), flt = ctx.createBiquadFilter(), g = ctx.createGain(); flt.type = type; flt.frequency.value = f; flt.Q.value = q;
  env(g, t0, peak, Math.min(0.01, dur / 3), dur); n.connect(flt); flt.connect(g); g.connect(ctx.destination); n.start(t0);
}

function wav(buf: AudioBuffer): Blob {
  const d = buf.getChannelData(0), n = d.length, out = new DataView(new ArrayBuffer(44 + n * 2));
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); out.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, SR, true); out.setUint32(28, SR * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); w(36, "data"); out.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 0x7fff, true);
  return new Blob([out.buffer], { type: "audio/wav" });
}

export async function synthSfx(id: string): Promise<File> {
  const dur = { whoosh: 1.0, swish: 0.55, pop: 0.3, ding: 1.4, click: 0.12, sparkle: 1.0, boing: 0.7, applause: 2.6, drumroll: 1.9, thunder: 2.6 }[id] ?? 1;
  const ctx = new OfflineAudioContext(1, Math.ceil(SR * dur), SR);
  switch (id) {
    case "whoosh": { const n = noise(ctx, 1), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = "bandpass"; f.Q.value = 1.2; f.frequency.setValueAtTime(250, 0); f.frequency.exponentialRampToValueAtTime(3400, 0.55); f.frequency.exponentialRampToValueAtTime(900, 1); env(g, 0, 0.9, 0.45, 1); n.connect(f); f.connect(g); g.connect(ctx.destination); n.start(0); break; }
    case "swish": { const n = noise(ctx, 0.6), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = "bandpass"; f.Q.value = 2; f.frequency.setValueAtTime(3600, 0); f.frequency.exponentialRampToValueAtTime(500, 0.5); env(g, 0, 0.8, 0.06, 0.55); n.connect(f); f.connect(g); g.connect(ctx.destination); n.start(0); break; }
    case "pop": tone(ctx, 700, 110, 0, 0.18, 0.9); burst(ctx, 0, 0.04, 0.4, "highpass", 2500); break;
    case "ding": tone(ctx, 1318, 1318, 0, 1.3, 0.55); tone(ctx, 2637, 2637, 0, 0.9, 0.22); tone(ctx, 3951, 3951, 0, 0.5, 0.1); break;
    case "click": burst(ctx, 0, 0.03, 0.9, "highpass", 1800); tone(ctx, 900, 400, 0, 0.05, 0.3, "square"); break;
    case "sparkle": [1046, 1318, 1568, 2093, 2637].forEach((f, i) => tone(ctx, f, f, i * 0.1, 0.5, 0.3)); break;
    case "boing": { const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(); o.frequency.setValueAtTime(160, 0); o.frequency.exponentialRampToValueAtTime(520, 0.12); o.frequency.exponentialRampToValueAtTime(190, 0.65); lfo.frequency.value = 22; lg.gain.value = 35; lfo.connect(lg); lg.connect(o.frequency); env(g, 0, 0.8, 0.01, 0.7); o.connect(g); g.connect(ctx.destination); o.start(0); lfo.start(0); o.stop(0.75); lfo.stop(0.75); break; }
    case "applause": for (let i = 0; i < 160; i++) { const t0 = Math.random() * 2.2, k = Math.sin((Math.min(t0, 2.2) / 2.2) * Math.PI); burst(ctx, t0, 0.03 + Math.random() * 0.05, (0.15 + Math.random() * 0.35) * (0.3 + k), "bandpass", 900 + Math.random() * 2400, 0.8); } break;
    case "drumroll": { let t0 = 0, gap = 0.09; while (t0 < 1.55) { burst(ctx, t0, 0.07, 0.5 + t0 * 0.2, "lowpass", 320); tone(ctx, 180, 90, t0, 0.07, 0.25); t0 += gap; gap = Math.max(0.028, gap * 0.95); } burst(ctx, 1.6, 0.25, 1, "lowpass", 500); tone(ctx, 140, 45, 1.6, 0.3, 0.9); burst(ctx, 1.6, 0.35, 0.5, "highpass", 4000); break; }
    case "thunder": { const n = noise(ctx, 2.6), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = "lowpass"; f.frequency.setValueAtTime(900, 0); f.frequency.exponentialRampToValueAtTime(90, 2.4); g.gain.setValueAtTime(0.0001, 0); g.gain.linearRampToValueAtTime(1, 0.12); g.gain.exponentialRampToValueAtTime(0.35, 0.9); g.gain.exponentialRampToValueAtTime(0.0001, 2.55); n.connect(f); f.connect(g); g.connect(ctx.destination); n.start(0); break; }
    default: break;
  }
  const buf = await ctx.startRendering();
  return new File([wav(buf)], `sfx-${id}.wav`, { type: "audio/wav" });
}
