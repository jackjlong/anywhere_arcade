import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BoxGeometry,
  Color,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  Scene,
  ShaderChunk,
  type Texture,
  type WebGLRenderer,
} from "three";
import { campusDaylight } from "./daylight.ts";
import {
  air,
  applyLook,
  glassMaterial,
  harmonize,
  installLook,
  light,
  palette,
  sunOffset,
} from "./look.ts";
import { withBlankCanvas } from "./testWorld.ts";

const luminance = ({ r, g, b }: Color) => 0.213 * r + 0.715 * g + 0.072 * b;

test("one sun, one shade and one haze cover the whole campus", () => {
  const scene = new Scene();
  const sun = new DirectionalLight();
  const renderer = {} as WebGLRenderer;
  const daylight = campusDaylight(scene, renderer, sun);
  withBlankCanvas(daylight.prepareSky);
  assert(scene.getObjectByName("Campus sky"));
  assert.equal(scene.children.filter((child) => child instanceof HemisphereLight).length, 1);
  assert.equal((scene.fog as FogExp2).density, air.density);
  assert.equal(scene.environmentIntensity, light.environment);
  assert.equal(renderer.toneMappingExposure, light.exposure);
  assert.deepEqual(sun.position, sunOffset);

  const legacyScene = new Scene();
  const legacySun = new DirectionalLight();
  const legacyRenderer = {} as WebGLRenderer;
  const legacy = campusDaylight(legacyScene, legacyRenderer, {} as Texture, legacySun);
  legacy.update(-100, -1);
  assert.equal(legacySun.intensity, sun.intensity);
  assert.equal(legacySun.color.getHex(), sun.color.getHex());
  assert.equal((legacyScene.fog as FogExp2).density, (scene.fog as FogExp2).density);
  assert.equal(legacyRenderer.toneMappingExposure, renderer.toneMappingExposure);
});

test("shade is cooler than sunlight and never close to black", () => {
  const sun = new Color(light.sun).multiplyScalar(light.sunIntensity / Math.PI);
  const shade = new Color(light.skyFill)
    .lerp(new Color(light.groundFill), 0.5)
    .multiplyScalar(light.fillIntensity / Math.PI);
  const lit = sun.clone().add(shade);
  const contrast = luminance(lit) / luminance(shade);
  assert(contrast > 2.2 && contrast < 5, "contrast " + contrast);
  assert(shade.b / shade.r > lit.b / lit.r + 0.15);
});

test("haze keeps landmarks at 700 m and separates the mountains without erasing them", () => {
  installLook();
  const formula = /float haze = ([\d.]+) \* \(1\. - exp\(-fogDensity \* length\(vFogRay\)\)\);/;
  const most = Number(ShaderChunk.fog_fragment.match(formula)?.[1]);
  const hazeAt = (metres: number) => most * (1 - Math.exp(-metres * air.density));
  assert.equal(most, air.most);
  assert(hazeAt(40) < 0.02);
  assert(hazeAt(700) < 0.25);
  assert(hazeAt(2200) > hazeAt(700) + 0.2);
  assert(hazeAt(9000) <= air.most && air.most < 0.9);
});

test("the look pulls stray tints toward the palette, keeps wall/roof separation and leaves glass alone", () => {
  const distance = (a: Color, b: Color) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
  const target = new Color(palette.tile);
  const stray = new Color(0xc93a12);
  const before = distance(stray, target);
  assert(distance(harmonize(stray.clone()), target) < before);
  assert(luminance(harmonize(new Color(0x050505))) > 0.03);

  const sandstone = harmonize(new Color(palette.sandstone));
  const tile = harmonize(new Color(palette.tile));
  const brick = harmonize(new Color(palette.brick));
  const limestone = harmonize(new Color(palette.limestone));
  assert(luminance(sandstone) > luminance(tile) + 0.08);
  assert(tile.r - tile.g > sandstone.r - sandstone.g);
  assert(luminance(tile) > luminance(brick));
  assert(luminance(limestone) >= luminance(new Color(palette.limestone)));

  const group = new Group();
  const dark = new MeshStandardMaterial({ color: 0x000000 });
  const glass = glassMaterial();
  const original = glass.color.getHex();
  group.add(new Mesh(new BoxGeometry(), dark), new Mesh(new BoxGeometry(), dark), new Mesh(new BoxGeometry(), glass));
  applyLook(group);
  // A material shared by two meshes is only moved once.
  assert.equal(dark.color.getHex(), harmonize(new Color(0)).getHex());
  assert.equal(glass.color.getHex(), original);
});

test("the shared shader parts match Three.js and installLook is idempotent", () => {
  installLook();
  installLook();
  assert.match(ShaderChunk.lights_physical_pars_fragment, /smoothstep\( -\.02/);
  assert.match(ShaderChunk.lights_lambert_pars_fragment, /smoothstep\( -\.02/);
  assert.match(ShaderChunk.tonemapping_pars_fragment, /CustomToneMapping/);
  assert.match(ShaderChunk.map_fragment, /LOOK_FINISH/);
  assert.match(ShaderChunk.opaque_fragment, /LOOK_GLASS/);
  assert.match(ShaderChunk.fog_fragment, /hazeTone/);
});
