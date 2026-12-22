/**
 * **A picture that failed before React was listening.** Server-rendered
 * `<img>` tags start loading at once; if the publisher answers 404 before
 * hydration, `onError` was never attached and never fires, so the broken-image
 * glyph stays. As a ref callback this notices an image that has already
 * finished loading with no pixels and reports it, so the caller can fall back
 * exactly as it does for a later `onError`.
 */
export function failedBeforeHydration(
  onFail: () => void,
): (img: HTMLImageElement | null) => void {
  return (img) => {
    if (img && img.complete && img.naturalWidth === 0 && img.currentSrc) {
      onFail();
    }
  };
}
