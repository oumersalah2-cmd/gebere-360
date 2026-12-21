export type Point = { lat: number; lng: number };
const rad = Math.PI / 180;
const e = Math.sqrt(0.0066943799901413165);
const q = (s: number) =>
  (1 - e * e) *
  (s / (1 - e * e * s * s) - Math.log((1 - e * s) / (1 + e * s)) / (2 * e));
const pole = q(1),
  phi = 5 * rad,
  beta0 = Math.asin(q(Math.sin(phi)) / pole);
const R = 6378137 * Math.sqrt(pole / 2);
const D =
  (6378137 * Math.cos(phi)) /
  (Math.sqrt(1 - e * e * Math.sin(phi) ** 2) * R * Math.cos(beta0));

// EPSG method 9820, ellipsoidal Lambert azimuthal equal area, WGS84.
// Use the original pixel grid, not the resampled overview image.
export function gridCell({ lat, lng }: Point) {
  if (!(lat >= 3 && lat <= 15.5 && lng >= 32 && lng <= 49)) return null;
  const b = Math.asin(q(Math.sin(lat * rad)) / pole),
    l = (lng - 20) * rad;
  const B =
    R *
    Math.sqrt(
      2 /
        (1 +
          Math.sin(beta0) * Math.sin(b) +
          Math.cos(beta0) * Math.cos(b) * Math.cos(l)),
    );
  const east = B * D * Math.cos(b) * Math.sin(l);
  const north =
    (B / D) *
    (Math.cos(beta0) * Math.sin(b) -
      Math.sin(beta0) * Math.cos(b) * Math.cos(l));
  const x = Math.floor((east - 1431250) / 250),
    y = Math.floor((1132500 - north) / 250);
  if (x < 0 || y < 0 || x >= 6494 || y >= 5123) return null;
  return {
    x,
    y,
    path:
      "/ethiosis/" + Math.floor(x / 512) + "-" + Math.floor(y / 512) + ".bin",
    offset: 2 * ((y % 512) * 512 + (x % 512)),
  };
}

export async function readPH(point: Point, signal: AbortSignal) {
  const cell = gridCell(point);
  if (!cell) return null;
  const response = await fetch(cell.path, { signal });
  if (!response.ok || !response.body) throw Error("Map tile unavailable");
  const bytes = await new Response(
    response.body.pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
  if (bytes.byteLength !== 524288) throw Error("Invalid soil tile");
  const value = new DataView(bytes).getUint16(cell.offset, true);
  if (value > 1400) throw Error("Invalid pH");
  return value ? value / 100 : null;
}

// Choose an interior point even for concave polygons, using the longest
// intersection of the polygon with its middle horizontal scanline.
export function plotPoint(points: Point[]): Point | null {
  if (
    points.length < 3 ||
    points.some((p) => !Number.isFinite(p.lat) || !Number.isFinite(p.lng))
  )
    return null;
  const ys = points.map((p) => p.lat),
    lat = (Math.min(...ys) + Math.max(...ys)) / 2;
  const xs: number[] = [];
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length];
    if (a.lat > lat !== b.lat > lat)
      xs.push(a.lng + ((lat - a.lat) * (b.lng - a.lng)) / (b.lat - a.lat));
  });
  xs.sort((a, b) => a - b);
  let best = 0,
    result = null;
  for (let i = 1; i < xs.length; i += 2) {
    const width = xs[i] - xs[i - 1];
    if (width > best) {
      best = width;
      result = { lat, lng: (xs[i] + xs[i - 1]) / 2 };
    }
  }
  return result;
}
