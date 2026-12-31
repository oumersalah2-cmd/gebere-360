import { needsPhotoDetail } from '@gebere/shared';

// Avoid a second lossy encoding for small plain JPEGs. Re-encode phone photos
// with EXIF, comments, extra application data or trailing bytes to strip metadata.
export function plainJpeg(url: string): boolean {
  const prefix = "data:image/jpeg;base64,";
  if (!url.startsWith(prefix) || url.length > 700_000) return false;
  const bytes = atob(url.slice(prefix.length));
  return bytes.startsWith("\xff\xd8\xff\xe0\x00\x10JFIF\x00") &&
    bytes.indexOf("\xff\xd9") === bytes.length - 2 &&
    !/\xff[\xe0-\xef\xfe]/.test(bytes.slice(4));
}

// Downsample before asking the browser for pixels. A phone photo can be
// several megapixels. Transparent areas should count as a plain background.
export function needsLeafRetake(canvas: HTMLCanvasElement) {
  const scale = Math.min(1, 256 / Math.max(canvas.width, canvas.height));
  const sample = document.createElement('canvas');
  const width = sample.width = Math.max(1, Math.round(canvas.width * scale));
  const height = sample.height = Math.max(1, Math.round(canvas.height * scale));
  const ctx = sample.getContext('2d');
  if (!ctx) return true;
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(canvas, 0, 0, width, height);
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const gray = new Uint8Array(width * height);
  for (let p = 0, i = 0; p < gray.length; p++, i += 4) {
    gray[p] = Math.round((54 * rgba[i] + 183 * rgba[i+1] + 19 * rgba[i+2]) / 256);
  }
  return needsPhotoDetail(gray, width, height);
}
