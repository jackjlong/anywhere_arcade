import { test } from "node:test";
import assert from "node:assert/strict";
import { DirectionalLight, FogExp2, Scene, type Texture, type WebGLRenderer } from "three";
import { campusDaylight, norlinLight } from "./daylight.ts";

test("Norlin light stays constant from the west lawn through the doors and fades along the walks", () => {
  for (const [x, z] of [[-205, -1], [-100.75, -1.12], [-58, -29], [-27.4, -1]]) {
    assert.equal(norlinLight(x, z), 1);
  }
  for (const [x, z] of [[-280, -102], [-249, -1], [80, 0], [-100, 72], [-100, -74]]) {
    assert.equal(norlinLight(x, z), 0);
  }
  for (const sample of [(d: number) => norlinLight(-207 - d, -1), (d: number) => norlinLight(-116, 31 + d)]) {
    let previous = sample(0);
    for (let i = 1; i <= 42; i++) {
      const t = sample(i);
      assert(t <= previous && previous - t < 0.04);
      previous = t;
    }
    assert.equal(previous, 0);
  }
});

test("walking away and jumping back restores the original lighting without changing the sun direction", () => {
  const scene = new Scene();
  const sun = new DirectionalLight(0xffdfb5, 3.5);
  const renderer = { toneMappingExposure: 1.02 } as WebGLRenderer;
  const light = campusDaylight(scene, renderer, {} as Texture, sun);
  const fog = scene.fog as FogExp2;
  const state = () => [sun.color.getHex(), sun.intensity, renderer.toneMappingExposure, fog.color.getHex(), fog.density];
  const outside = state();
  const direction = sun.position.clone();
  light.update(-100, -1);
  const inside = state();
  assert(inside[1] > outside[1]);
  light.update(-227.5, -1);
  const halfway = state();
  assert(halfway[2] > outside[2] && halfway[2] < inside[2]);
  light.update(-280, -102);
  assert.deepEqual(state(), outside);
  light.update(-227.5, -1);
  assert.deepEqual(state(), halfway);
  light.update(-27.4, -1);
  assert.deepEqual(state(), inside);
  assert.deepEqual(sun.position, direction);
});
