/**
 * How many pixels a scene may draw. These scenes are limited by fill rate, not
 * by scripting, so resolution is the one dial that matters: start from a sensible
 * budget for the graphics chip, then turn it down if frames arrive late.
 */
const KEY = "touchgrass:detail";
const FLOOR = 0.3;
let detail: number | undefined;
let budget: number | undefined;

function megapixels() {
  if (budget) return budget;
  budget = 5.5e6;
  try {
    const gl = document.createElement("canvas").getContext("webgl");
    // Firefox names the chip directly; Chrome and Safari only do so through the extension.
    let chip = String(gl?.getParameter(gl.RENDERER) ?? "");
    if (/webkit/i.test(chip)) {
      const info = gl!.getExtension("WEBGL_debug_renderer_info");
      if (info) chip = String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL));
    }
    if (!gl || /intel(?!.*arc)|swiftshader|llvmpipe|basic render|mali|powervr|adreno.*[1-6]\d\d/i.test(chip)) budget = 1.6e6;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {}
  return budget;
}

function level() {
  if (detail === undefined) {
    detail = 1;
    try {
      detail = Math.min(1, Math.max(FLOOR, Number(sessionStorage.getItem(KEY)) || 1));
    } catch {}
  }
  return detail;
}

/** Device pixels per CSS pixel for a scene covering `area` CSS pixels in total. */
export function density(area: number) {
  const fit = Math.sqrt((megapixels() * level()) / area);
  return Math.max(0.6, Math.min(window.devicePixelRatio || 1, 2, fit));
}

/** Frames are taking `ms` each: spend fewer pixels. Returns false once there's nothing left to give. */
export function easeOff(ms: number) {
  const now = level();
  if (now <= FLOOR) return false;
  detail = Math.max(FLOOR, now * Math.min(0.75, Math.max(0.4, 16 / ms)));
  try {
    sessionStorage.setItem(KEY, String(detail));
  } catch {}
  return true;
}
