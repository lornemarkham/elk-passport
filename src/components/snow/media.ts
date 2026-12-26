/** Phone-side picture handling for Snow: shrink a photo, or grab a clip's still. */

/** Downscale on the phone: ~900px JPEG keeps a day's photos inside storage. */
export async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => bad(new Error("not an image"));
      i.src = url;
    });
    const scale = Math.min(1, 900 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.width * scale));
    c.height = Math.max(1, Math.round(img.height * scale));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.72);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * A still from a clip (a JPEG data URL). The clip itself is not uploaded:
 * there is no clip storage on a snow day yet (Sesh Wars ADR 019), so the crew
 * sees this frame and the clip stays on the phone that filmed it.
 */
export async function frameOf(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.src = url;
    await new Promise<void>((ok, bad) => {
      video.onloadeddata = () => ok();
      video.onerror = () => bad(new Error("not a video"));
    });
    if (Number.isFinite(video.duration) && video.duration > 0) {
      await new Promise<void>((ok) => {
        video.onseeked = () => ok();
        video.currentTime = Math.min(1, video.duration / 2);
      });
    }
    const scale = Math.min(
      1,
      900 / Math.max(video.videoWidth, video.videoHeight, 1),
    );
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(video.videoWidth * scale));
    c.height = Math.max(1, Math.round(video.videoHeight * scale));
    c.getContext("2d")!.drawImage(video, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.72);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto)
    return crypto.randomUUID();
  const h = () => Math.floor(Math.random() * 16).toString(16);
  return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, h);
}
