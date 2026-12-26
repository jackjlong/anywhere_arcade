// Exercise the production shell and the standalone file in the existing WebKit runner.
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const missing = {
  script: /\/assets\/[^/]+\.js$/,
  style: /\/assets\/[^/]+\.css$/,
  asset: /\/terrain\/front-range\.png$/,
};

async function inject(page, kind, errors) {
  if (missing[kind]) {
    // One real 404. The same URL must work again on retry.
    const contentType = { script: "application/javascript", style: "text/css", asset: "image/png" }[kind];
    await page.route(missing[kind], (route) => route.fulfill({ status: 404, contentType, body: "" }), {
      times: 1,
    });
  } else if (kind === "webgl") {
    await page.addInitScript(() => {
      if (sessionStorage.getItem("testedWebGL")) return;
      sessionStorage.setItem("testedWebGL", "yes");
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === "webgl2" ? null : getContext.call(this, type, ...args);
      };
    });
  } else {
    await page.route(/^https?:/, (route) => {
      errors.push("Offline request: " + route.request().url());
      return route.abort();
    });
  }
}

async function playable(page) {
  await page.waitForFunction(
    () => window.__campusReady || document.querySelector("#loading")?.dataset.failure,
  );
  assert(await page.evaluate(() => window.__campusReady));
  assert(await page.isHidden("#loading"));
  // Being drawn is not enough: the student must stand in view on the quad.
  const pose = await page.evaluate(() => window.campusSnapshot());
  assert(pose.avatar && pose.triangles > 50000, JSON.stringify(pose));
  assert(pose.headNdc < 1 && pose.feetNdc > -1 && pose.headNdc > pose.feetNdc, JSON.stringify(pose));
  assert(Math.hypot(pose.x + 100.75, pose.z + 1.12) < 0.02, JSON.stringify(pose));
}

// A slow image must not cause a forced reload or leave a retry button over play.
async function slowLoad(browser, url, output) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await page.route(missing.asset, async (route) => {
    await held;
    await route.continue();
  });
  try {
    await page.goto(url + "?inspect", { waitUntil: "domcontentloaded" });
    // WebKit waits for all resources before screenshots. Inspect the live
    // status instead while the terrain request is deliberately pending.
    await page.waitForFunction(() => document.querySelector("#loadingMessage").textContent.includes("2 of 3"));
    assert(await page.isHidden("#retry"));
    await page.keyboard.press("m");
    assert(!(await page.isVisible("#panel")));
    await page.waitForSelector("#retry", { timeout: 25000 });
    assert.equal(await page.getAttribute("#loading", "data-failure"), null);
    assert.match(await page.textContent("#loadingMessage"), /wait or try again/);
    release();
    await playable(page);
    assert(await page.isHidden("#retry"));
    await page.screenshot({ path: path.join(output, "resumed.jpg"), quality: 95 });
    console.log("Slow download resumed without reload.");
  } finally {
    release();
    await page.close();
  }
}

// A frozen frame cannot rely on later animation updates to upload the
// visible tree instances. The top-left canopy should obscure the blue sky.
async function openingFrame(browser, url, output) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    await page.goto(url + "?shot=quad&inspect");
    await playable(page);
    const png = await page.screenshot({ path: path.join(output, "opening.png") });
    const canopy = await page.evaluate(async (data) => {
      const image = new Image();
      image.src = data;
      await image.decode();
      const ctx = document.createElement("canvas").getContext("2d");
      ctx.drawImage(image, 0, 0, 300, 150, 0, 0, 300, 150);
      const pixels = ctx.getImageData(0, 0, 300, 150).data;
      let leaves = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 1] > pixels[i + 2] + 10) leaves++;
      }
      return leaves / (pixels.length / 4);
    }, "data:image/png;base64," + png.toString("base64"));
    console.log("Opening canopy fraction", canopy);
    assert(canopy > 0.4, "Missing foreground canopy in the first campus frame");
  } finally {
    await page.close();
  }
}

module.exports = async function recovery(browser, url, output, snapshot, together) {
  const failure = async (kind) => {
    const phone = kind === "context";
    const page = await browser.newPage(
      phone
        ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
        : { viewport: { width: 1280, height: 800 } },
    );
    page.setDefaultTimeout(60000);
    const errors = [];
    let retrying = false;
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      const text = message.text();
      if (!retrying && missing[kind]) {
        const source = message.location().url;
        if ((!source || missing[kind].test(source)) && /Failed to load resource.*404/.test(text)) return;
        if (kind === "script" && /module script|importing a module/i.test(text)) return;
      }
      errors.push(text.slice(0, 500));
    });
    try {
      await inject(page, kind, errors);
      await page.goto((phone ? pathToFileURL(path.resolve(snapshot)).href : url) + "?inspect");
      if (phone) {
        await playable(page);
        await page.tap("#map");
        await page.waitForSelector("#panel[open]");
        // Exercise the loss handler without interfering with the host GPU.
        await page.dispatchEvent("#view", "webglcontextlost", { cancelable: true });
      }
      await page.waitForFunction(() => window.__campusReady || document.querySelector("#loading").dataset.failure);
      assert.equal(await page.getAttribute("#loading", "data-failure"), kind);
      assert(!(await page.evaluate(() => window.__campusReady)));
      for (const id of ["loadingTitle", "loadingMessage", "retry"]) {
        assert(await page.isVisible("#" + id));
        assert((await page.textContent("#" + id)).trim());
      }
      await page.keyboard.press("m");
      assert(await page.evaluate(() => document.querySelector("#panel").open === false));
      assert(
        await page.evaluate(() => ["hud", "view", "panel"].every((id) => document.getElementById(id).inert)),
      );
      await page.screenshot({ path: path.join(output, "recovery-" + kind + ".jpg"), quality: 95 });

      retrying = true;
      if (!phone) assert.equal(await page.evaluate(() => document.activeElement.id), "retry");
      await Promise.all([
        page.waitForEvent("framenavigated", (frame) => frame === page.mainFrame()),
        phone ? page.tap("#retry") : page.keyboard.press("Enter"),
      ]);
      await playable(page);
      if (phone) await page.tap("#map");
      else await page.keyboard.press("m");
      await page.waitForSelector("#panel[open] #plan");
      assert.deepEqual(errors, []);
      console.log("Recovery passed:", kind);
    } finally {
      await page.close();
    }
  };
  // The slow download waits 15 seconds, so start it first.
  await together([
    () => slowLoad(browser, url, output),
    () => openingFrame(browser, url, output),
    ...["style", "script", "webgl", "asset", "context"].map((kind) => () => failure(kind)),
  ]);
};
