/** Norlin Library lawn. Shared world origin for the Boulder campus. */
export const ORIGIN = { lat: 40.00868, lon: -105.27086 } as const

const A = 6378137
const F = 1 / 298.257223563
const E2 = F * (2 - F)
const LAT0 = (ORIGIN.lat * Math.PI) / 180

/** Prime-vertical radius of curvature at the origin, meters. */
export const RN = A / Math.sqrt(1 - E2 * Math.sin(LAT0) ** 2)
/** Meridional radius of curvature at the origin, meters. */
export const RM = (A * (1 - E2)) / (1 - E2 * Math.sin(LAT0) ** 2) ** 1.5

/**
 * Local tangent plane. X is east meters, Z is south meters.
 * GeoJSON in this area already uses that plane: coordinates are [x, z].
 */
export function projectToLocal(lat: number, lon: number): { x: number; z: number } {
  const x = ((lon - ORIGIN.lon) * Math.PI) / 180 * RN * Math.cos(LAT0)
  const z = -(((lat - ORIGIN.lat) * Math.PI) / 180) * RM
  return { x, z }
}
