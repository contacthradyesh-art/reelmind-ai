/** Canvas format shared by the renderer, captions and elements. 9:16 = Shorts/Reels, 16:9 = YouTube. */
export type Aspect = "9:16" | "16:9";
export const DIMS = { w: 1080, h: 1920, aspect: "9:16" as Aspect };
export const aspectDims = (a?: Aspect) => (a === "16:9" ? { w: 1920, h: 1080 } : { w: 1080, h: 1920 });
export function setDims(a?: Aspect) { const d = aspectDims(a); DIMS.w = d.w; DIMS.h = d.h; DIMS.aspect = a === "16:9" ? "16:9" : "9:16"; }
