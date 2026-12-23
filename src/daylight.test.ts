import { test } from "node:test";
import assert from "node:assert/strict";
import { Color, DirectionalLight, FogExp2, Group, HemisphereLight, Mesh, MeshStandardMaterial, BoxGeometry, Scene, ShaderChunk, type WebGLRenderer } from "three";
import { campusDaylight } from "./daylight.ts";
import { air, applyLook, glassMaterial, harmonize, hazeAt, installLook, light, palette, sunOffset } from "./look.ts";

const luminance = ({ r, g, b }: Color) => 0.213 * r + 0.715 * g + 0.072 * b;

test("one sun, one shade and one haze cover the whole campus", () => {
  const scene = new Scene();
  const sun = new DirectionalLight();
  const renderer = {} as WebGLRenderer;
  const daylight = campusDaylight(scene, renderer, sun);
  // Nothing in the interface takes a position, so no place can differ.
  assert.deepEqual(Object.keys(daylight), ["prepareSky"]);
  assert.equal(scene.children.filter((child) => child instanceof HemisphereLight).length, 1);
  assert.equal((scene.fog as FogExp2).density, air.density);
  assert.equal(renderer.toneMappingExposure, light.exposure);
  assert.deepEqual(sun.position, sunOffset);
});

test("shade is cooler than sunlight and never close to black", () => {
  const sun = new Color(light.sun).multiplyScalar(light.sunIntensity / Math.PI);
  const shade = new Color(light.skyFill).lerp(new Color(light.groundFill), 0.5).multiplyScalar(light.fillIntensity / Math.PI);
  const lit = sun.clone().add(shade);
  const contrast = luminance(lit) / luminance(shade);
  assert(contrast > 2.2 && contrast < 5, "contrast " + contrast);
  assert(shade.b / shade.r > lit.b / lit.r + 0.15);
});

test("haze keeps landmarks at 700 m and separates the mountains without erasing them", () => {
  assert(hazeAt(40) < 0.02);
  assert(hazeAt(700) < 0.25);
  assert(hazeAt(2200) > hazeAt(700) + 0.2);
  assert(hazeAt(9000) <= air.most && air.most < 0.9);
});

test("the look pulls stray tints toward the palette, lifts black and leaves glass alone", () => {
  const distance = (a: Color, b: Color) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
  const target = new Color(palette.tile);
  const stray = new Color(0xc93a12);
  const before = distance(stray, target);
  assert(distance(harmonize(stray.clone()), target) < before);
  assert(luminance(harmonize(new Color(0x050505))) > 0.03);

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

test("the shared shader parts still match the installed Three.js", () => {
  installLook();
  assert.match(ShaderChunk.lights_physical_pars_fragment, /smoothstep\( -\.02/);
  assert.match(ShaderChunk.lights_lambert_pars_fragment, /smoothstep\( -\.02/);
  assert.match(ShaderChunk.map_fragment, /LOOK_FINISH/);
  assert.match(ShaderChunk.opaque_fragment, /LOOK_GLASS/);
  assert.match(ShaderChunk.fog_fragment, /hazeTone/);
});
