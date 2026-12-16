/** Shared world frame. Do not move the origin. */

export const ORIGIN = {
  lat: 40.00868,
  lon: -105.27086,
  name: "Norlin Library lawn",
} as const;

const A = 6378137.0;
const E2 = (1 / 298.257223563) * (2 - 1 / 298.257223563);
const LAT0 = (ORIGIN.lat * Math.PI) / 180;
const LON0 = (ORIGIN.lon * Math.PI) / 180;

function geodeticToEcef(lat: number, lon: number, h = 0): [number, number, number] {
  const s = Math.sin(lat);
  const c = Math.cos(lat);
  const n = A / Math.sqrt(1 - E2 * s * s);
  return [(n + h) * c * Math.cos(lon), (n + h) * c * Math.sin(lon), (n * (1 - E2) + h) * s];
}

const [X0, Y0, Z0] = geodeticToEcef(LAT0, LON0, 0);
const SL = Math.sin(LAT0);
const CL = Math.cos(LAT0);
const SO = Math.sin(LON0);
const CO = Math.cos(LON0);

/** WGS84 to local meters. x is east, z is south. */
export function toLocal(latDeg: number, lonDeg: number): { x: number; z: number } {
  const [x, y, z] = geodeticToEcef((latDeg * Math.PI) / 180, (lonDeg * Math.PI) / 180, 0);
  const dx = x - X0;
  const dy = y - Y0;
  const dz = z - Z0;
  const east = -SO * dx + CO * dy;
  const north = -SL * CO * dx - SL * SO * dy + CL * dz;
  return { x: east, z: -north };
}
