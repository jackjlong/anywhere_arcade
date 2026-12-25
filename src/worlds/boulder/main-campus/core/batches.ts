import {
  BoxGeometry,
  CanvasTexture,
  Color,
  PlaneGeometry,
  SRGBColorSpace,
  BufferGeometry,
  DoubleSide,
  FrontSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  type Side,
} from "three";
import { glassMaterial, palette, tint } from "../../../../look.ts";
import { norlinFinishes, projectFinish, westTerrace } from "./norlin.ts";
import type { Bucket, Bay, Facade, FacadeBatches } from "./facade.ts";

const TRIM = { color: palette.limestone, roughness: 0.78, metalness: 0 };

// Smooth tan concrete, matched to the shaded beam in the Regent photograph.
const PRECAST = { color: palette.concrete, roughness: 0.86, metalness: 0 };

const DOOR = { color: palette.ink, roughness: 0.5, metalness: 0.06 };

function bayMatrix(bay: Bay, target: Matrix4) {
  target.set(
    bay.ax * bay.w,
    0,
    bay.ix * bay.d,
    bay.x,
    0,
    bay.h,
    0,
    bay.y,
    bay.az * bay.w,
    0,
    bay.iz * bay.d,
    bay.z,
    0,
    0,
    0,
    1,
  );
}

function addInstances(
  group: Group,
  name: string,
  geometry: BufferGeometry,
  material: MeshStandardMaterial,
  bays: Bay[],
  cast: boolean,
) {
  if (!bays.length) return;
  const mesh = new InstancedMesh(geometry, material, bays.length);
  mesh.name = name;
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  const matrix = new Matrix4();
  bays.forEach((bay, index) => {
    bayMatrix(bay, matrix);
    mesh.setMatrixAt(index, matrix);
    if (name === "window-bays") {
      const variation = Math.abs(Math.sin(bay.x * 4.95 + bay.z * 3.08 + bay.y * 2.6));
      mesh.setColorAt(
        index,
        new Color(variation < 0.14 ? 0xf3d5a4 : 0xc7e0ed).multiplyScalar(0.58 + variation * 0.64),
      );
    }
  });
  mesh.instanceMatrix.needsUpdate = true;
  group.add(mesh);
}

/** Reuse one six-light sash throughout the secondary halls. A single
 * outward-facing quad per bay carries the mullions and the deep reveal. */
function sash() {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 300;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#3b3f4e";
  ctx.fillRect(0, 0, 192, 300);
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 2; col++) {
      const x = col * 91 + 8,
        y = row * 97 + 8;
      ctx.fillStyle = "#c3cfe2";
      ctx.fillRect(x, y, 85, 91);
    }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const material = glassMaterial({ map, color: 0xffffff });
  return { geometry: new PlaneGeometry().rotateY(Math.PI), material };
}

/** Drop the buried +Z back face (inside the masonry wall) from repeated bay boxes. */
function openBackBox(): BufferGeometry {
  const box = new BoxGeometry(1, 1, 1);
  const index = box.getIndex()!;
  const normals = box.getAttribute("normal");
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    if (normals.getZ(a) > 0.5) continue;
    kept.push(a, index.getX(i + 1), index.getX(i + 2));
  }
  box.setIndex(kept);
  return box;
}

function standard(
  params: { color: number; roughness: number; metalness: number; envMapIntensity?: number },
  side: Side = FrontSide,
) {
  return new MeshStandardMaterial({ ...params, side });
}

function addMesh(group: Group, name: string, bucket: Bucket, material: MeshStandardMaterial, cast: boolean) {
  const geometry = bucket.geometry();
  if (!geometry) return;
  if (material.map) projectFinish(geometry, name === "terracotta-roofs" ? "tile" : "sandstone");
  const mesh = new Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  group.add(mesh);
}

/** Submit shared draws in stable material order, including the unique Norlin entrance. */
export function renderBatches(batches: FacadeBatches, elevationAt: Facade["elevationAt"]): Group {
  const { walls, buff, rose, slate, tile, trim, precast, doors, glass, frames, recesses } = batches;
  const group = new Group();
  group.name = "main-campus-buildings";

  const finishes = norlinFinishes();
  group.add(westTerrace(elevationAt, finishes));

  addMesh(group, "sandstone-walls", walls, finishes.sandstone, true);
  const brick = finishes.sandstone.clone();
  brick.color.copy(tint(palette.brick));
  addMesh(group, "buff-walls", buff, brick, true);
  const roseStone = finishes.sandstone.clone();
  roseStone.color.copy(tint(0xb48878));
  addMesh(group, "rose-walls", rose, roseStone, true);
  const tileMat = finishes.tile;
  tileMat.side = DoubleSide;
  tileMat.shadowSide = FrontSide;
  addMesh(group, "terracotta-roofs", tile, tileMat, true);
  addMesh(group, "limestone-trim", trim, standard(TRIM), true);
  addMesh(group, "precast-concrete", precast, standard(PRECAST), true);
  addMesh(group, "doors", doors, standard(DOOR), true);
  addMesh(group, "hill-roofs", slate, standard({ color: 0x504c48, metalness: 0, roughness: 0.94 }), true);

  const recessGeo = openBackBox();
  const windows = sash();
  addInstances(group, "window-frames", recessGeo, standard(TRIM), frames, true);
  addInstances(group, "window-recesses", recessGeo, standard({ ...TRIM, color: 0xc8b9a3 }), recesses, true);
  addInstances(group, "window-bays", windows.geometry, windows.material, glass, false);
  for (const name of ["window-frames", "window-recesses"]) {
    const obj = group.getObjectByName(name);
    if (obj) obj.userData.tier = "detail";
  }
  const bayObj = group.getObjectByName("window-bays");
  if (bayObj) bayObj.userData.tier = "windows";

  return group;
}
