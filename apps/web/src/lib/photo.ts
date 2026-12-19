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
