export interface Bounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export function inBounds(lat: number, lng: number, b: Bounds): boolean {
  return lat <= b.north && lat >= b.south && lng >= b.west && lng <= b.east;
}