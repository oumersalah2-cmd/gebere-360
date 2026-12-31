// A mostly uniform canvas with a few crisp edges (e.g. a diagram or map)
// can pass a blur check. Sample 8-bit grayscale at a maximum of 256 px per
// side. Allow uniform backgrounds when the subject itself has rich texture.
// Passing this screen says nothing about the crop or a disease.
export function needsPhotoDetail(gray: Uint8Array, width: number, height: number) {
  if (width < 5 || height < 5 || width * height !== gray.length) return true;
  let flat = 0;
  let textured = 0;
  const count = (width - 4) * (height - 4);
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      const i = y * width + x;
      const center = gray[i], left = gray[i - 2], right = gray[i + 2];
      const up = gray[i - 2 * width], down = gray[i + 2 * width];
      const spread = Math.max(center, left, right, up, down) - Math.min(center, left, right, up, down);
      if (spread <= 2) flat++;
      if (spread >= 15) textured++;
    }
  }
  return flat > count * 0.4 && textured < count * 0.32;
}
