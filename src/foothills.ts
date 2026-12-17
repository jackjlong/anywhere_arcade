import { terrainVisibility, type Volumes } from "./visibility.ts";
import {
  Color,
  Float32BufferAttribute,
  ImageLoader,
  type LoadingManager,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  type Scene,
} from "three";

/** Mapzen Terrarium DEM, zoom 12. At Norlin's latitude a pixel spans
 * 29.27 m. PNG stores (height in metres - 1500) / 5, every other row. */
export function addFoothills(scene: Scene, manager: LoadingManager) {
  let filter: ((view: Volumes) => void) | undefined;
  new ImageLoader(manager).load("./terrain/front-range.png", (image) => {
    const canvas = document.createElement("canvas");
    const w = (canvas.width = image.width),
      h = (canvas.height = image.height);
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const heights = context.getImageData(0, 0, w, h).data;
    const step = 29.27;
    const surface = new PlaneGeometry((w - 1) * step, (h - 1) * 2 * step, w - 1, h - 1);
    surface.rotateX(-Math.PI / 2);
    surface.translate((10.5 + (w - 1) / 2 - 320.396) * step, 0, (72.5 + h - 1 - 392.013) * step);
    const p = surface.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const metres = heights[4 * i] * 5 + 1500 - 1646.9;
      p.setY(i, metres);
    }
    surface.computeVertexNormals();
    // Aerial perspective is baked by range. Steep east faces expose rock.
    const normal = surface.getAttribute("normal");
    const colors = [];
    const pine = new Color(0x304739),
      rock = new Color(0xad7765),
      haze = new Color(0xaabfe1);
    for (let i = 0; i < p.count; i++) {
      const slope = 1 - normal.getY(i);
      const strata = Math.sin(p.getX(i) * 0.032 + p.getY(i) * 0.049 + p.getZ(i) * 0.003);
      const stone = Math.min(1, Math.max(0, (slope - 0.065) * 6 + 0.11 * strata));
      const shade = 0.38 + 0.55 * normal.getY(i) + 0.37 * normal.getZ(i) - 0.4 * normal.getX(i);
      const distance = Math.hypot(p.getX(i), p.getZ(i));
      const color = pine
        .clone()
        .lerp(rock, stone)
        .multiplyScalar(shade)
        .lerp(haze, 1 - Math.exp(-distance * 0.000145));
      colors.push(color.r, color.g, color.b);
    }
    surface.setAttribute("color", new Float32BufferAttribute(colors, 3));
    const hills = new Mesh(surface, new MeshBasicMaterial({ vertexColors: true, fog: false }));
    hills.name = "Front Range";
    scene.add(hills);
    // The full western DEM spans 18 km north to south. Its bounding sphere
    // intersects even when looking east. Cull by tiles using the same views
    // as the campus surface, preserving every original sample and normal.
    const cull = terrainVisibility(surface);
    filter = (view) => {
      cull(view);
      hills.visible = surface.drawRange.count > 0;
    };
  });
  return (view: Volumes) => filter?.(view);
}
