/** Shared Norlin lawn frame. X east, Y up, Z south. Matches build_grounds.py. */

export const ORIGIN_LAT = 40.00868;
export const ORIGIN_LON = -105.27086;

const latRad = (ORIGIN_LAT * Math.PI) / 180;

export const METERS_PER_DEGREE_LAT =
  111132.92 -
  559.82 * Math.cos(2 * latRad) +
  1.175 * Math.cos(4 * latRad) -
  0.0023 * Math.cos(6 * latRad);

export const METERS_PER_DEGREE_LON =
  111412.84 * Math.cos(latRad) -
  93.5 * Math.cos(3 * latRad) +
  0.118 * Math.cos(5 * latRad);

/** GeoJSON position is [east_m, south_m, up_m]. */
export interface LocalPoint {
  x: number;
  y: number;
  z: number;
}

export function project(lat: number, lon: number): { x: number; z: number } {
  return {
    x: (lon - ORIGIN_LON) * METERS_PER_DEGREE_LON,
    z: (ORIGIN_LAT - lat) * METERS_PER_DEGREE_LAT,
  };
}

export function fromCoordinate(position: number[]): LocalPoint {
  return {
    x: position[0],
    y: position.length > 2 ? position[2] : 0,
    z: position[1],
  };
}
