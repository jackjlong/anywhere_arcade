// Optional standalone WebKit comparison. Keep screenshots and WebGL probes
// outside the three timing trials so neither affects their frame intervals.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

// Inject only for a separate resource run. Count submitted bytes, not VRAM.
// During a sprint the only offscreen draws are for the directional shadow.
function instrument() {
  const gl = WebGL2RenderingContext.prototype;
  const totals = {
    bufferDataBytes: 0,
    bufferSubDataBytes: 0,
    offscreenDraws: 0,
    offscreenTriangles: 0,
  };
  window.submitted = totals;
  let offscreen = false;
  const bind = gl.bindFramebuffer;
  gl.bindFramebuffer = function (target, framebuffer) {
    if (target !== this.READ_FRAMEBUFFER) offscreen = framebuffer !== null;
    return bind.apply(this, arguments);
  };
  for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) {
    const draw = gl[name];
    gl[name] = function (...args) {
      if (offscreen) {
        totals.offscreenDraws++;
        const count = args[name.startsWith("drawArrays") ? 2 : 1];
        const instances = name.endsWith("Instanced") ? args.at(-1) : 1;
        if (args[0] === this.TRIANGLES) totals.offscreenTriangles += count * instances / 3;
      }
      return draw.apply(this, args);
    };
  }
  for (const name of ["bufferData", "bufferSubData"]) {
    const upload = gl[name];
    gl[name] = function (...args) {
      const data = args[name === "bufferData" ? 1 : 2];
      // WebGL 2 source offsets and lengths are in elements.
      const size = data.BYTES_PER_ELEMENT || 1;
      totals[name + "Bytes"] += typeof data === "number" ? data :
        args[4] ? args[4] * size : data.byteLength - (args[3] || 0) * size;
      return upload.apply(this, args);
    };
  }
}

async function sprint({ startX, z, warmup, metres }) {
  const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  window.campusVisit(startX, z, -Math.PI / 2, 0.06);
  await nextFrame();
  const frames = [];
  const deadline = performance.now() + 60000;
  let previous, baseline, fromX;
  for (const code of ["ShiftLeft", "KeyW"]) window.dispatchEvent(new KeyboardEvent("keydown", { code }));
  try {
    while (performance.now() < deadline) {
      const now = await nextFrame();
      const pose = window.campusSnapshot();
      if (!pose.avatar || Math.abs(pose.z - z) > 0.02 || pose.triangles < 1000) throw Error("Invalid quad view");
      if (pose.x < startX + warmup) continue;
      if (previous === undefined) {
        fromX = pose.x;
        baseline = { ...window.submitted };
      } else {
        frames.push({ ms: now - previous, x: pose.x, draws: pose.draws, triangles: pose.triangles });
      }
      previous = now;
      if (pose.x >= startX + warmup + metres) {
        for (const key of Object.keys(baseline)) baseline[key] = window.submitted[key] - baseline[key];
        return { fromX, toX: pose.x, frames, submitted: baseline };
      }
    }
    throw Error("Quad sprint stalled");
  } finally {
    for (const code of ["KeyW", "ShiftLeft"]) window.dispatchEvent(new KeyboardEvent("keyup", { code }));
  }
}

function summarize(frames) {
  const times = frames.map((f) => f.ms).sort((a, b) => a - b);
  const n = times.length;
  assert(n > 50 && times[0] >= 0);
  const mean = (key) => frames.reduce((sum, f) => sum + f[key], 0) / n;
  const slow = (ms) => 100 * times.filter((t) => t > ms).length / n;
  return {
    count: n,
    medianMs: (times[Math.floor((n - 1) / 2)] + times[Math.floor(n / 2)]) / 2,
    p95Ms: times[Math.ceil(n * 0.95) - 1],
    over33msPct: slow(33),
    over50msPct: slow(50),
    meanDraws: mean("draws"),
    meanTriangles: mean("triangles"),
  };
}

async function measure(page, name, profile, route) {
  await page.waitForSelector("#dragHint", { state: "hidden" });
  profile.trials = [];
  for (let i = 1; i <= 3; i++) {
    const { fromX, toX, frames } = await page.evaluate(sprint, route);
    const summary = summarize(frames);
    profile.trials.push({ fromX, toX, summary, frames });
    console.log(name, i, summary);
  }
  await page.evaluate(instrument);
  const { frames, submitted } = await page.evaluate(sprint, route);
  assert(submitted.offscreenTriangles > 0 && submitted.bufferSubDataBytes > 0);
  profile.resources = { frames: frames.length, submitted };
  console.log(name, profile.resources);
}

// Separate visual check for the shadow map after the opening reflection.
// Advance the scene clock by one shadow refresh per pose, then hold the
// animation still while WebKit captures it. Never run this in timing trials.
async function shadows(page, url, ready, save) {
  await page.addInitScript(() => {
    let time = 0;
    performance.now = () => time;
    window.advanceScene = () => { time += 50; };
  });
  await ready(page, url);
  await page.addStyleTag({ content: "#hud { display: none !important }" });
  for (const [id, ...pose] of [
    ["east", -100.75, -1.12, -Math.PI / 2, 0.06],
    ["turn", -100.75, -1.12, Math.PI / 2, 0.06],
    ["return", -100.75, -1.12, -Math.PI / 2, 0.06],
    ["lawn", -76, -1.12, -Math.PI / 2, 0.06],
    ["oblique", -58, -29, -2, 0.19],
    ["terrace", -44, -1, 1.57, 0.075],
    ["bridge", -280, -102.32, 1.15034, -0.025],
    // Cross the western lighting transition in both directions.
    ["outside", -249, -1, -Math.PI / 2, 0.06],
    ["approach", -227.5, -1, -Math.PI / 2, 0.06],
    ["inside", -205, -1, -Math.PI / 2, 0.06],
    ["leaving", -227.5, -1, -Math.PI / 2, 0.06],
    ["reentry", -100.75, -1.12, -Math.PI / 2, 0.06],
  ]) {
    const state = await page.evaluate(async (pose) => {
      window.campusVisit(...pose);
      window.advanceScene();
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      return window.campusSnapshot();
    }, pose);
    assert(state.avatar && state.triangles > 1000 && Math.abs(state.yaw - pose[2]) < 0.01);
    await save(id);
  }
}

module.exports = async function benchmark(browser, url, output, ready, navigate) {
  const route = { startX: -100.75, z: -1.12, warmup: 10, metres: 32 };
  const results = { webkit: browser.version(), route, profiles: {} };
  for (const [name, width, height, dpr] of [["phone", 390, 844, 2], ["desktop", 1440, 900, 1]]) {
    const phone = name === "phone";
    const page = await browser.newPage({
      viewport: { width, height }, hasTouch: phone, isMobile: phone, deviceScaleFactor: dpr,
    });
    const requests = [];
    await page.route(/^https?:/, (route) => {
      requests.push(route.request().url());
      return route.abort();
    });
    const save = (id) => page.screenshot({ path: path.join(output, name + "-" + id + ".png") });
    try {
      if (process.env.BENCHMARK === "shadows") {
        await shadows(page, url, ready, save);
        assert.deepEqual(requests, []);
        continue;
      }
      await ready(page, url);
      const profile = await page.evaluate(() => {
        const canvas = document.querySelector("#view");
        return {
          viewport: [innerWidth, innerHeight], dpr: devicePixelRatio,
          canvas: [canvas.width, canvas.height], maxTouchPoints: navigator.maxTouchPoints,
          coarsePointer: matchMedia("(pointer: coarse)").matches,
        };
      });
      assert.deepEqual(profile.viewport, [width, height]);
      assert.equal(profile.dpr, dpr);
      assert.equal(profile.coarsePointer, phone);
      results.profiles[name] = profile;
      if (phone) await page.tap("#walk");
      else await page.click("#walk");
      assert.equal(await page.isVisible("#jump"), phone);
      // The first navigation tick paints the radar and labels together.
      await page.waitForFunction(() => document.querySelector("#nearby").textContent === "Norlin Quad");
      await save("controls");
      if (process.env.BENCHMARK === "districts") {
        profile.courses = {};
        await page.waitForSelector("#dragHint", { state: "hidden" });
        for (const [area, startX, z] of [
          ["Norlin", -100.75, -1.12],
          ["Williams", 1576, 1008.87],
          ["Aerospace", 2252, -112.1],
          ["Kittredge", 614, 605.74],
        ]) {
          const course = { ...route, startX, z };
          const { frames, fromX, toX } = await page.evaluate(sprint, course);
          const summary = summarize(frames);
          profile.courses[area] = { course, fromX, toX, summary, frames };
          console.log(name, area, summary);
          await save(area);
        }
        assert.deepEqual(requests, []);
        fs.writeFileSync(path.join(output, "benchmark.json"), JSON.stringify(results, null, 2) + "\n");
        continue;
      }
      if (process.env.BENCHMARK !== "stills") await measure(page, name, profile, route);
      await page.addInitScript(instrument);
      profile.stills = {};
      for (const id of ["quad", "portico", "steps", "west"]) {
        await navigate(page, url, id);
        profile.stills[id] = await page.evaluate(() => ({
          pose: window.campusSnapshot(), submitted: window.submitted,
        }));
        await save(id);
      }
      assert.deepEqual(requests, []);
      fs.writeFileSync(path.join(output, "benchmark.json"), JSON.stringify(results, null, 2) + "\n");
    } finally {
      await page.close();
    }
  }
};
