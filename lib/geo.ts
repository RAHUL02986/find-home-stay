/** Web-mercator helpers for the slippy map + distance maths. */

export const TILE_SIZE = 256;

export function lngToWorldX(lng: number, zoom: number): number {
  return ((lng + 180) / 360) * TILE_SIZE * Math.pow(2, zoom);
}

export function latToWorldY(lat: number, zoom: number): number {
  const clamped = Math.max(-85.0511, Math.min(85.0511, lat));
  const rad = (clamped * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * TILE_SIZE * Math.pow(2, zoom);
}

export function worldXToLng(x: number, zoom: number): number {
  return (x / (TILE_SIZE * Math.pow(2, zoom))) * 360 - 180;
}

export function worldYToLat(y: number, zoom: number): number {
  const n = Math.PI - (2 * Math.PI * y) / (TILE_SIZE * Math.pow(2, zoom));
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

export interface Bounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export function boundsFor(center: { lat: number; lng: number }, zoom: number, width: number, height: number): Bounds {
  const cx = lngToWorldX(center.lng, zoom);
  const cy = latToWorldY(center.lat, zoom);
  return {
    west: worldXToLng(cx - width / 2, zoom),
    east: worldXToLng(cx + width / 2, zoom),
    north: worldYToLat(cy - height / 2, zoom),
    south: worldYToLat(cy + height / 2, zoom),
  };
}

export function inBounds(lat: number, lng: number, b: Bounds): boolean {
  return lat <= b.north && lat >= b.south && lng >= b.west && lng <= b.east;
}

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Distance from a point to the viewport centre, in km (used for "nearest" copy). */
export function distanceLabel(km: number): string {
  if (km < 1) return `${Math.max(100, Math.round((km * 1000) / 100) * 100)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

export function tileUrl(z: number, x: number, y: number): string {
  const max = Math.pow(2, z);
  const wrappedX = ((x % max) + max) % max;
  return `https://basemaps.cartocdn.com/rastertiles/voyager/${z}/${wrappedX}/${y}.png`;
}