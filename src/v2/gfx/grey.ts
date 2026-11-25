// 灰白化。greyInPlace 是純像素運算（可用 Vitest 測）；greyCanvas 是 canvas 包裝（只在瀏覽器用）。

/** 把 RGBA 像素就地轉成灰階（感知亮度），alpha 不動。darken 再乘上去：1 = 原亮度，0.35 = 深灰剪影。 */
export function greyInPlace(d: Uint8ClampedArray, darken = 1): void {
  for (let i = 0; i < d.length; i += 4) {
    const y = Math.round((0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) * darken);
    d[i] = y; d[i + 1] = y; d[i + 2] = y;
  }
}

export function greyCanvas(src: HTMLCanvasElement | HTMLImageElement, darken = 1): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const g = c.getContext('2d')!;
  g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, c.width, c.height);
  greyInPlace(img.data, darken);
  g.putImageData(img, 0, 0);
  return c;
}
