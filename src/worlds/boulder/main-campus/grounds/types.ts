/** Walks, roads, plazas, and named quads for main campus. No buildings. */

export type RoadClass = "arterial" | "street" | "path" | "cycle";

export type GreenKind = "quad" | "lawn" | "field" | "garden";

export interface LineProps {
  class: RoadClass;
  highway: string;
  surface: string;
  width_m: number;
  width_source: "osm" | "est_width" | "lanes" | "default";
  length_m: number;
  osm_id: string;
  part?: number;
  name?: string;
  service?: string;
  footway?: string;
  sidewalk?: string;
  access?: string;
  cycleway?: string;
  oneway?: "yes" | "-1";
  bridge?: boolean;
  tunnel?: boolean;
  layer?: number;
}

export interface PlazaProps {
  class: "path";
  kind: "plaza";
  highway: "pedestrian";
  surface: string;
  osm_id: string;
  name?: string;
}

export interface GreenProps {
  name?: string;
  kind: GreenKind;
  surface: "grass" | "garden";
  osm_id: string;
}

export interface GeoFeature<P> {
  type: "Feature";
  properties: P;
  geometry: {
    type: "LineString" | "Polygon";
    coordinates: number[][] | number[][][];
  };
}

export interface GeoCollection<P> {
  type: "FeatureCollection";
  name: string;
  crs_note: string;
  features: GeoFeature<P>[];
}

export interface Landmark {
  name: string;
  x: number;
  z: number;
  note: string;
}

export interface RibbonMesh {
  osmId: string;
  name?: string;
  class: RoadClass;
  surface: string;
  widthM: number;
  /** xyz, Three.js order: east, up, south. */
  positions: Float32Array;
  normals: Float32Array;
  indices: Uint32Array;
}
