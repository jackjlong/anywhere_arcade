import { surfaces } from "./districts.ts";
import { Color, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { roads, SPAWN, type CampusWorld } from "./campus.ts";
import { clearView } from "./worlds/boulder/main-campus/landscape/createLandscape.ts";
import { dynamicVisibility, type Volumes } from "./visibility.ts";
import { cameraReach } from "./motion.ts";

// OSM way ID, initial fractions along the walk (negative walks in reverse).
// The three Norlin diagonals and terrace stay well away from the spawn camera.
const walks: [number, number[]][] = [
  [274904422, [0.23, -0.54, 0.84]],
  [274904379, [0.36, -0.69, 0.8]],
  [274904390, [-0.29]],
  [274904400, [0.2, -0.63]],
  [28828323, [-0.4, 0.82]],
  [274904383, [0.18, -0.65]],
  [274904394, [-0.2, 0.67]],
  [46147861, [0.26, -0.77]],
  [274904406, [0.34, -0.66]],
  [274904375, [-0.2, 0.75]],
  [208190983, [-0.4]],
  [216703141, [0.23, -0.77]],
  [216703148, [0.32, -0.76]],
  [46202558, [0.41]],
  [46371908, [-0.19, 0.33, -0.55, 0.84]],
  [46371887, [0.41]],
  [46371960, [-0.36, 0.86]],
  // Varsity, Sewall, Stadium Drive and the east walk.
  [46198142, [0.65]],
  [274904397, [-0.24, 0.71]],
  [46275956, [0.1, -0.46, 0.74]],
  [274904425, [-0.56]],
  [482557831, [0.12, -0.42, 0.68]],
  [1435787138, [0.37, -0.72]],
  [534140135, [-0.16, 0.57, 0.86]],
  // Colorado Avenue, Balch plaza, the Rec, residential walks and C4C.
  [482557823, [0.16, -0.6, 0.91]],
  [505706789, [0.12, -0.59]],
  [550474926, [-0.38, 0.77]],
  [1027106278, [0.27, -0.68]],
  [383959963, [0.19, -0.57]],
  [878376685, [-0.32, 0.68]],
  [482555226, [0.17, -0.67]],
  [879412651, [0.32, -0.61]],
  [1278557968, [0.31, -0.76]],
  // Seed additional groups on mapped sidewalks by the district entrances.
  ...[
    28775461, 46371878, 46493391, 211160367, 264632645, 878796410, 58187432, 194217254, 194217255, 194216348,
    216703115, 216703116, 214006609, 214006610, 214006620, 99613202, 203498311, 203504333, 898163984,
    74841885, 74841893, 74841896, 74841897, 99445266, 194217259, 203306875, 203361173, 203532383, 203532385,
    203532415, 74841902,
  ].map((id, i): [number, number[]] => [id, i % 3 ? [0.16 + (i % 5) * 0.12] : [-0.18, 0.67]]),
];

type Point = { x: number; z: number };
function pathFor(id: number, world: CampusWorld) {
  const feature = roads.features.find((f) => f.properties.osm_id === "way/" + id);
  const line =
    (feature?.geometry.coordinates as number[][] | undefined) ??
    surfaces.streets.find((s) => s.id === id)?.line;
  if (!line) return;
  const points = line.map(([x, z]) => ({ x, z }));
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z));
  }
  const total = lengths[lengths.length - 1];

  function sample(t: number): Point {
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < t) i++;
    const a = points[i - 1],
      b = points[i];
    const k = (t - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
  }

  // OSM lines sometimes continue through modeled planters and steps. Keep
  // the longest unobstructed interval including a shoulder on either side.
  const walls = { rings: world.rings, nearTrunks: [] };
  let start = 0,
    end = 0,
    open = 0;
  for (let d = 0; d < total; d += 0.5) {
    const p = sample(d);
    const free =
      cameraReach(p, 0, walls, 0.64) === 0.64 &&
      cameraReach(p, Math.PI, walls, 0.64) === 0.64 &&
      cameraReach(p, Math.PI / 2, walls, 0.64) === 0.64 &&
      cameraReach(p, -Math.PI / 2, walls, 0.64) === 0.64;
    if (!free) open = d + 0.5;
    else if (d - open > end - start) {
      start = open;
      end = d;
    }
  }
  if (end - start < 12) return;
  const length = end - start - 4;
  function point(d: number, lane: number) {
    const t = start + 2 + d;
    const a = sample(t - 0.5),
      b = sample(t + 0.5);
    const dx = b.x - a.x,
      dz = b.z - a.z;
    return { x: (a.x + b.x) / 2 - dz * lane, z: (a.z + b.z) / 2 + dx * lane };
  }
  return { length, point };
}

const tops = [0x994434, 0x2c685a, 0xe8d7ad, 0x203355, 0xc28734, 0x4c7089, 0x663547, 0x32313a];
const trousers = [0x293648, 0x705749, 0x252534, 0x3d5370, 0x524d44];
const skins = [0x9d5838, 0xe2ae8f, 0x794535, 0xc48757, 0xe1a37a];
const hair = [0x43291e, 0x211b1b, 0x874831, 0xb58c5e];

/** One instanced draw for all visible pedestrians. Positions follow the same
 * surveyed path centerlines as the pavement. These walkers are scenery. */
export function createPeople(world: CampusWorld) {
  let count = 0;
  const people = walks.flatMap(([id, starts]) => {
    const path = pathFor(id, world);
    if (!path) return [];
    return starts.map((fraction) => {
      const i = count++;
      const remaining = (fraction < 0 ? 2 + fraction : fraction) * path.length;
      return {
        path,
        offset: remaining,
        // People sharing a lane keep their spacing, with different stride lengths.
        speed: 1.16 + (id % 11) * 0.037,
        height: 0.92 + ((i * 3) % 8) * 0.019,
        i,
      };
    });
  });

  // Small groups pause at the lawn edges. Positions are illustrative.
  // Reuse the moving figures' batch and proportions, including when seated.
  const groups = [
    [334, 279, 1.3],
    [347, 297, -0.3],
    [274, 315, 2.2],
    [242, 276, -0.61],
    [6, -157, 2.5],
    [-26, -132, 1.9],
    [-75, 8, 0.17],
    [-124, -17, 0.38],
    [-146, 9, -1.03],
    [-184, -10, 2.36],
    [-209, 12, 0.58],
    [303, 308, 0.54],
    [309, 265, -1.19],
    [-70, -10, 0.72],
  ];
  const figures = new InstancedMesh(
    new RoundedBoxGeometry(1, 1, 1, 1, 0.385),
    new MeshStandardMaterial({ roughness: 0.85 }),
    people.length * 28 + groups.length * 68,
  );
  figures.material.onBeforeCompile = clearView;
  // Tints choose the shader, so they exist before anyone is placed.
  figures.instanceColor = new InstancedBufferAttribute(new Float32Array(figures.count * 3), 3);
  figures.name = "campus-pedestrians";
  figures.castShadow = figures.receiveShadow = true;
  figures.frustumCulled = false;
  world.scene.add(figures);
  const visibility = dynamicVisibility(figures);

  let slot = 0,
    elapsed = 0;
  const pos = new Vector3(),
    scale = new Vector3(),
    axis = new Vector3(1, 0, 0),
    up = new Vector3(0, 1, 0);
  const rotation = new Quaternion(),
    yaw = new Quaternion();
  const base = new Matrix4(),
    local = new Matrix4(),
    color = new Color();

  function part(tint: number, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) {
    local.compose(pos.set(x, y, z), rotation.setFromAxisAngle(axis, tilt), scale.set(w, h, d));
    figures.setMatrixAt(slot, local.premultiply(base));
    figures.setColorAt(slot++, color.setHex(tint));
  }

  function update(dt: number, x: number, z: number) {
    elapsed += dt;
    slot = 0;
    for (const { path, offset, speed, height, i } of people) {
      // A narrow semicircular turnaround joins the two directions at each end.
      const { length, point } = path;
      const cycle = 2 * length + Math.PI * 0.8;
      const along = (offset + elapsed * speed) % cycle;
      const forward = along < cycle / 2;
      const leg = along % (cycle / 2);
      const arc = Math.max(0, leg - length) / 0.4;
      const d = Math.min(length, leg) + 0.4 * Math.sin(arc);
      const travel = forward ? d : length - d;
      const lane = (forward ? 0.4 : -0.4) * Math.cos(arc);
      const center = point(travel, lane);
      if ((center.x - x) ** 2 + (center.z - z) ** 2 > 112 ** 2) continue;
      const ahead = point(travel + 0.25, lane);
      const angle = Math.atan2(center.x - ahead.x, center.z - ahead.z) + (forward ? 0 : Math.PI) + arc;
      const ground = world.elevationAt(center.x, center.z);
      base.compose(
        pos.set(center.x, ground, center.z),
        yaw.setFromAxisAngle(up, angle),
        scale.setScalar(height),
      );
      const phase = ((offset + elapsed * speed) / (0.748 * height)) * Math.PI + i * 2.7;
      const swing = Math.sin(phase);
      const waist = 0.844 + 0.036 * Math.cos(phase * 2);
      const shirt = tops[i % tops.length],
        pants = trousers[(i * 3) % trousers.length];
      const skin = skins[i % skins.length],
        hairTint = hair[Math.floor(i / 3) % hair.length];
      const luggage = i % 3 ? 0x232f3b : 0x904a2d;
      part(pants, 0, waist + 0.02, 0, 0.345, 0.203, 0.231);
      part(shirt, 0, waist + 0.301, 0, 0.406, 0.54, 0.286, -0.04);
      part(skin, 0, waist + 0.572, -0.009, 0.142, 0.128, 0.138);
      part(skin, 0, waist + 0.704, -0.031, 0.216, 0.246, 0.224);
      part(hairTint, 0, waist + 0.795, 0, 0.257, 0.158, 0.253);
      if (i % 3 === 0) part(hairTint, 0, waist + 0.666, 0.084, 0.239, 0.235, 0.107);
      if (i % 5 === 2) part(hairTint, 0, waist + 0.778, 0.148, 0.14, 0.147, 0.117);
      if (i % 4 === 1) {
        part(shirt, 0, waist + 0.824, 0, 0.263, 0.126, 0.26);
        part(shirt, 0, waist + 0.783, -0.134, 0.207, 0.022, 0.153);
      }
      for (const s of [-1, 1]) {
        const shades = i % 3 === 1;
        part(
          0x191d22,
          s * 0.047,
          waist + 0.706,
          -0.144,
          shades ? 0.085 : 0.016,
          shades ? 0.038 : 0.02,
          0.013,
        );
      }
      part(0x7f3d32, 0, waist + 0.65, -0.14, 0.036, 0.008, 0.011);
      if (i % 4 !== 3) {
        part(luggage, 0, waist + 0.28, 0.212, 0.331, 0.424, 0.166);
        part(0x41516a, 0, waist + 0.18, 0.288, 0.25, 0.153, 0.054);
        part(0xe7b870, 0, waist + 0.359, 0.296, 0.073, 0.039, 0.01);
      }
      for (const s of [-1, 1]) {
        const knee = 0.12 + 0.51 * Math.max(0, Math.cos(phase) * s);
        const thigh = 0.454 * s * swing + knee / 2;
        const shin = thigh - knee;
        const y = waist - 0.396 * Math.cos(thigh),
          k = -0.396 * Math.sin(thigh);
        const foot = k - 0.397 * Math.sin(shin);
        part(pants, s * 0.093, (waist + y) / 2, k / 2, 0.171, 0.457, 0.176, thigh);
        part(
          pants,
          s * 0.093,
          y - 0.19 * Math.cos(shin),
          k - 0.19 * Math.sin(shin),
          0.143,
          0.442,
          0.151,
          shin,
        );
        part(
          i % 3 ? 0xece8d9 : 0x252731,
          s * 0.093,
          Math.max(0.061, y - 0.397 * Math.cos(shin) - 0.035),
          foot - 0.042,
          0.14,
          0.119,
          0.253,
        );
        const arm = -s * swing * 0.381 - 0.143;
        const elbowY = waist + 0.455 - 0.29 * Math.cos(arm),
          elbowZ = -0.29 * Math.sin(arm);
        part(shirt, s * 0.224, waist + 0.455 - 0.145 * Math.cos(arm), elbowZ / 2, 0.16, 0.378, 0.16, arm);
        part(
          i % 3 ? shirt : skin,
          s * 0.238,
          elbowY - 0.118 * Math.cos(arm + 0.358),
          elbowZ - 0.118 * Math.sin(arm + 0.358),
          0.126,
          0.287,
          0.132,
          arm + 0.358,
        );
        part(
          skin,
          s * 0.238,
          elbowY - 0.285 * Math.cos(arm + 0.358),
          elbowZ - 0.285 * Math.sin(arm + 0.358),
          0.087,
          0.136,
          0.099,
        );
      }
    }
    for (const [i, [cx, cz, a]] of groups.entries()) {
      if ((cx - x) ** 2 + (cz - z) ** 2 > 95 ** 2) continue;
      for (const s of [-1, 1]) {
        const px = cx + s * 1.15 * Math.sin(a),
          pz = cz + s * 1.15 * Math.cos(a);
        const turn = a + (s < 0 ? Math.PI : 0);
        const j = i * 2 + (s > 0 ? 1 : 0),
          shirt = tops[j % tops.length],
          skin = skins[j % skins.length],
          pants = trousers[j % trousers.length];
        const talk = Math.sin(elapsed * 2.2 + j) * 0.5 + 0.5;
        base.compose(
          pos.set(px, world.elevationAt(px, pz), pz),
          yaw.setFromAxisAngle(up, turn),
          scale.setScalar(1),
        );
        const seated = i % 2 === 0;
        const reading = seated && (i + s + 1) % 4 === 0;
        const waist = seated ? 0.14 : 0.855;
        part(pants, 0, waist, 0, 0.36, 0.21, 0.25);
        part(shirt, 0, waist + 0.31, 0, 0.4, 0.54, 0.28, reading ? -0.13 : -0.03);
        part(skin, 0, waist + 0.59, 0, 0.13, 0.13, 0.14);
        part(skin, 0, waist + 0.716, -0.032, 0.215, 0.245, 0.218, reading ? -0.35 : 0.07 * talk);
        part(hair[j % hair.length], 0, waist + 0.795, -0.005, 0.241, 0.145, 0.242);
        for (const k of [-1, 1]) {
          const gesture = reading ? 0.86 : k === s ? talk : 0;
          part(0x181514, k * 0.05, waist + (reading ? 0.701 : 0.719), -0.143, 0.02, 0.023, 0.014);
          part(shirt, k * 0.239, waist + 0.35, -0.02, 0.144, 0.345, 0.15, 0.14);
          part(
            skin,
            k * 0.243,
            waist + 0.14 + gesture * 0.088,
            -0.154,
            0.099,
            0.282,
            0.107,
            1.15 + 0.95 * gesture,
          );
          part(skin, k * 0.243, waist + 0.089 + gesture * 0.195, -0.272, 0.104, 0.117, 0.095);
          if (seated) {
            part(pants, k * 0.12, 0.224, -0.19, 0.16, 0.47, 0.166, 2.02);
            part(pants, k * 0.12, 0.19, -0.555, 0.14, 0.454, 0.143, 1.05);
          } else {
            part(pants, k * 0.11, 0.437, 0, 0.162, 0.78, 0.181);
          }
          part(0xebe3cc, k * 0.12, 0.067, seated ? -0.82 : -0.056, 0.15, 0.127, 0.253);
        }
        if (seated) {
          if (reading) {
            // Open notebook resting across raised knees, spine and ruled pages.
            part(0x963c30, 0, 0.397, -0.344, 0.48, 0.03, 0.27, 0.57);
            for (const k of [-1, 1]) {
              part(0xefe2bd, k * 0.115, 0.414, -0.332, 0.22, 0.017, 0.249, 0.57);
              for (let n = -1; n <= 1; n++)
                part(0x8c907b, k * 0.115, 0.425 - n * 0.027, -0.327 + n * 0.042, 0.15, 0.006, 0.006, 0.57);
            }
          } else {
            part(0x458481, -0.37, 0.14, 0.04, 0.093, 0.28, 0.093);
            part(0x31313b, -0.37, 0.295, 0.04, 0.078, 0.034, 0.078);
          }
          part(0x394656, 0.413, 0.21, 0.03, 0.323, 0.44, 0.22, -0.22);
          part(0xca8c46, 0.413, 0.143, -0.093, 0.25, 0.169, 0.073);
        }
      }
    }
    figures.count = slot;
    visibility.refresh();
  }
  update(0, SPAWN.x, SPAWN.z);
  return {
    update,
    cull(view: Volumes) {
      visibility.cull(view);
    },
  };
}
