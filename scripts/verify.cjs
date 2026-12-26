// Optional local checks using the separate Playwright WebKit installation.
const { webkit } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");

const build = "dist/CU Boulder Sim.html";
const snapshot = process.argv[3] ?? build;

// Refuse a build older than its source. A file from elsewhere is a chosen
// baseline, so leave that alone.
function freshBuild() {
  if (path.resolve(snapshot) !== path.resolve(build)) return;
  const time = (file) => fs.statSync(file).mtimeMs;
  const sources = ["src", "data/processed", "public"].flatMap((dir) =>
    fs
      .readdirSync(dir, { recursive: true })
      .filter((file) => !/\.test\.ts$|\.DS_Store$/.test(file))
      .map((file) => path.join(dir, file)),
  );
  sources.push("index.html", "vite.config.ts", "THIRD_PARTY.md", "scripts/offline.mjs");
  const newer = sources.filter((file) => fs.statSync(file).isFile() && time(file) > time("dist/index.html"));
  if (time("dist/index.html") > time(build)) newer.push("dist/index.html");
  assert.deepEqual(newer, [], "The build is older than its source. Run npm run offline first.");
}

// Run separate pages at once, a few at a time. One failure must not hide the rest.
async function together(jobs, most = 4) {
  const queue = [...jobs];
  const failures = [];
  const work = async () => {
    for (let job; (job = queue.shift()); ) await job().catch((error) => failures.push(error));
  };
  await Promise.all(Array.from({ length: most }, work));
  if (failures.length) throw failures.length > 1 ? new AggregateError(failures) : failures[0];
}

async function verify(browser, url, output) {
  if (process.env.RECOVERY_ONLY) return require("./recovery.cjs")(browser, url, output, snapshot, together);
  const errors = [];
  const ready = async (page, location) => {
    page.on("pageerror", (e) => {
      console.error(e);
      errors.push(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") {
        console.error(m.text().slice(0, 1500));
        errors.push(m.text().slice(0, 900));
      }
    });
    page.setDefaultTimeout(60000);
    await navigate(page, location);
  };
  const navigate = async (page, location, shot) => {
    await page.goto(location + "?inspect" + (shot ? "&shot=" + shot : ""));
    await page.waitForFunction(
      () =>
        window.__campusReady || document.querySelector("#loading")?.dataset.failure,
      null,
      { timeout: 120000 },
    );
    assert(await page.evaluate(() => window.__campusReady), errors.join("\n"));
  };
  if (process.env.BENCHMARK) {
    await require("./benchmark.cjs")(browser, pathToFileURL(path.resolve(snapshot)).href, output, ready, navigate);
    assert.deepEqual(errors, []);
    return;
  }
  const save = (p, name) => p.screenshot({ path: path.join(output, name + ".jpg"), quality: 95 });
  const state = (p) => p.evaluate(() => window.campusSnapshot());
  // The view is drawn on the next frame. The small map follows within 65 ms.
  const drawn = (p) =>
    p.evaluate(async () => {
      const start = performance.now();
      for (let i = 0; i < 3 || performance.now() - start < 100; i++) await new Promise(requestAnimationFrame);
    });
  // Being drawn is not enough: the student must stand inside the picture.
  function standing(pose, x = pose.x, z = pose.z) {
    const inside = pose.headNdc < 1 && pose.feetNdc > -1 && pose.headNdc > pose.feetNdc;
    assert(pose.avatar && inside && pose.triangles > 50000, JSON.stringify(pose));
    assert(Math.hypot(pose.x - x, pose.z - z) < 0.02, JSON.stringify([x, z, pose]));
  }
  // Pass `settle` where the lens is still easing back after a sprint.
  async function visit(page, x, z, yaw, pitch = 0.06, settle = 0) {
    await page.evaluate((args) => window.campusVisit(...args), [x, z, yaw, pitch]);
    await (settle ? page.waitForTimeout(settle) : drawn(page));
    const pose = await state(page);
    standing(pose, x, z);
    assert(Math.abs(pose.yaw - yaw) < 0.01 && Math.abs(pose.pitch - pitch) < 0.01, JSON.stringify(pose));
    return pose;
  }
  // Picture name, title, x and z. The district run already has a "fiske" picture.
  const stops = [
    ["quad", "Norlin Quad", -100.75, -1.12],
    ["portico", "Norlin Library", -61, -7],
    ["old-main", "Old Main", -211, -14],
    ["macky", "Macky Auditorium", -163, -58],
    ["umc", "University Memorial Center", -128, 214],
    ["baker", "Baker Hall", 262, 267],
    ["varsity", "Varsity Lake", -280, -102.32],
    ["sewall", "Sewall Hall", -15, -142],
    ["folsom", "Folsom Field", 336, 56],
    ["farrand", "Farrand Field", 316, 284],
    ["rec", "Recreation Center", 116, -81],
    ["c4c", "Center for Community", 496, 427.2],
    ["engineering", "Engineering Center", 583, 151],
    ["events", "CU Events Center", 802, 366],
    ["kittredge", "Kittredge", 498, 653],
    ["law", "Wolf Law", 701, 790],
    ["creek", "Code Talker Hall", 106, -439],
    ["east", "Aerospace", 2314, -83],
    ["seec", "SEEC", 2366, -86],
    ["village", "Williams Village", 1706, 1144],
    ["cinc", "CINC", 2045, -940],
    ["leeds", "Leeds School of Business", 632, 408],
    ["fiske-stop", "Fiske Planetarium", 588, 567],
  ];
  // Pick a stop on the open map and check that it leads where it says.
  async function goToStop(page, i, touch = false) {
    const [, title, x, z] = stops[i];
    const button = page.locator("#stops button").nth(i);
    await (touch ? button.tap() : button.click());
    await drawn(page);
    assert.equal(await page.locator("#place").textContent(), title);
    const pose = await state(page);
    standing(pose, x, z);
    return pose;
  }
  if (process.env.CROSS_CAMPUS) {
    const page = await browser.newPage();
    await ready(page, pathToFileURL(path.resolve(snapshot)).href);
    const ground = await page.evaluate(() => window.campusGround());
    if (process.env.EXPORT_GROUND) fs.writeFileSync(path.join(output, "scene.json"), JSON.stringify(ground));
    await page.close();
    const { loop, everyBuilding } = await import("./cross-campus.mjs");
    const write = (name, walks) =>
      fs.writeFileSync(path.join(output, name + ".json"), JSON.stringify(walks, null, 2));
    const jobs = [async () => write("walk", await loop(ground))];
    if (process.env.EVERY_BUILDING) jobs.push(async () => write("buildings", await everyBuilding(ground)));
    await together(jobs);
    assert.deepEqual(errors, []);
    return;
  }
  if (process.env.DISTRICTS) {
    const both = async (portrait) => {
      const page = await browser.newPage({
        viewport: portrait ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        deviceScaleFactor: portrait ? 2 : 1,
        hasTouch: portrait,
        reducedMotion: "reduce",
      });
      const prefix = portrait ? "phone-" : "";
      await ready(page, pathToFileURL(path.resolve(snapshot)).href);
      await page.click("#walk");
      await page.click("#map");
      await save(page, prefix + "local");
      await page.click("#mapScale");
      await save(page, prefix + "all");
      await page.click(".close");
      if (portrait) {
        await page.tap("#help");
        await page.tap("#landmarks");
      } else await page.keyboard.press("h");
      assert(await page.isHidden("#bearing") && await page.isHidden("#radarButton"));
      assert.equal(await page.locator("#stops button").count(), stops.length);
      for (const [i, [id]] of stops.entries()) {
        await page.click("#map");
        const pose = await goToStop(page, i);
        await page.click("#walk");
        console.log(prefix + id, pose.x, pose.z, pose.y, pose.triangles);
        await save(page, prefix + id);
      }
      for (const [name, x, z, yaw, pitch] of [
        ["engineering-passage", 796, 156, 1.57, 0.17],
        ["bridge-19", 97, -294, 0, 0.12],
        ["bridge-east", 1714, -305, 0.32, 0.1],
        ["north-main", -213, -100, Math.PI, 0.23],
        ["oblique", -178, -23, 0.78, 0.2],
        ["fiske", 580, 567, -1.57, 0.13],
        ["stearns", 1600, 1107, 0, 0.32],
      ]) {
        await visit(page, x, z, yaw, pitch);
        await save(page, prefix + name);
      }
      await page.keyboard.press("h");
      assert(await page.isVisible("#bearing") && await page.isVisible("#radarButton"));
      await page.close();
    };
    await together([() => both(false), () => both(true)]);
    assert.deepEqual(errors, []);
    return;
  }
  const meters = async (page) => parseInt(await page.textContent("#destinationMeters"), 10);
  async function pin(page, query, touch = false) {
    const before = await state(page);
    if (touch) await page.tap("#map");
    else await page.keyboard.press("m");
    await page.fill("#lookup", query);
    if (touch) {
      await page.locator("#matches button").first().tap();
      await save(page, query === "CASE" ? "phone-case" : "phone-lookup");
      await page.tap("#pinDestination");
    } else {
      await page.keyboard.press("Enter");
    }
    await page.waitForSelector('#destinationGuide[data-state="walking"]');
    const after = await state(page);
    for (const key of ["x", "z", "yaw", "pitch", "distance"]) assert.equal(after[key], before[key]);
    standing(after);
    assert((await meters(page)) > 0);
  }
  async function guideControls(page) {
    await pin(page, "Norlin Library");
    assert.equal(await meters(page), 74);
    const angle = () =>
      page.locator("#destinationArrow").evaluate((el) => {
        const m = new DOMMatrix(getComputedStyle(el).transform);
        return Math.atan2(m.b, m.a);
      });
    assert(Math.abs(await angle()) < 0.01);
    await page.keyboard.down("j");
    await page.waitForFunction(() => window.campusSnapshot().yaw > -1);
    await page.keyboard.up("j");
    const turned = await state(page);
    assert(Math.abs((await angle()) - (turned.yaw + Math.PI / 2)) < 0.01);
    await page.click("#radarButton");
    await page.fill("#lookup", "1710 Hillside");
    assert.match(await page.textContent("#mapLabel"), /1710 Hillside/i);
    assert(await page.isVisible("#pinDestination"));
    await page.fill("#lookup", "no such place");
    assert(await page.isHidden("#pinDestination"));
    await page.keyboard.press("Enter");
    assert(await page.isVisible("#plan"));
    await page.fill("#lookup", "UMC");
    await page.click(".close");
    assert.match(await page.textContent("#destinationName"), /Norlin Library/);
    await page.click("#clearDestination");
    assert(await page.isHidden("#destinationGuide"));
    assert.equal((await state(page)).yaw, turned.yaw);
    await pin(page, "C4C");
    assert.match(await page.textContent("#destinationName"), /Center for Community/);
    // Click inside the library footprint (local origin), away from stops 1 and 2.
    await page.click("#map");
    const plan = await page.locator("#plan").boundingBox();
    await page.mouse.click(
      plan.x + (plan.width * (530 - 73 * 1.06)) / 1060,
      plan.y + (plan.height * (480 - 105 * 1.06)) / 960,
    );
    assert.match(await page.textContent("#mapLabel"), /Norlin Library/);
    await page.click("#pinDestination");
    assert.match(await page.textContent("#destinationName"), /Norlin Library/);
    assert.equal((await state(page)).yaw, turned.yaw);
    await page.keyboard.press("r");
    assert(await page.locator("#destinationGuide").evaluate((el) => el.hidden));
    assert.equal((await state(page)).yaw, -Math.PI / 2);
    await pin(page, "Norlin Library");
    await page.waitForFunction(() => document.querySelector("#direction").textContent === "E");
    await save(page, "walking");
    console.log("Pin, bearing, search preview, cancel and reset passed.");
  }
  async function norlin(page, prefix) {
    await visit(page, -29, -1.03, Math.PI / 2, 0.06, 240);
    await page.keyboard.press("Space");
    await page.waitForFunction(() => window.campusSnapshot().jumpHeight > 0.72);
    const pose = await state(page);
    console.log(prefix + "compressed jump", pose.jumpHeight, pose.headNdc, pose.feetNdc);
    standing(pose);
    await save(page, prefix + "door-jump");
    await page.waitForFunction(() => !window.campusSnapshot().airborne);
    for (const x of [-105, -111.1, -117.2]) {
      const frame = await visit(page, x, -1.12, -Math.PI / 2);
      console.log(prefix + "west lawn", x, frame.triangles);
      await save(page, prefix + "lawn" + x);
    }
  }
  async function crossings(page) {
    await visit(page, -280, -102.32, Math.atan2(20.04, 8.96), -0.025);
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    await page.waitForFunction(() => window.campusSnapshot().x < -292, null, { timeout: 15000 });
    await save(page, "bridge-run");
    await page.waitForFunction(() => window.campusSnapshot().x < -308, null, { timeout: 13000 });
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
    await visit(page, -70, -202.5, -Math.PI / 2, 0.02);
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    await page.waitForFunction(() => window.campusSnapshot().x > -60, null, { timeout: 12000 });
    await save(page, "through-arch");
    await page.waitForFunction(() => window.campusSnapshot().x > -36, null, { timeout: 15000 });
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
    console.log("Crossed bridge and entered courtyard", await state(page));
  }
  const districts = [
    ["euclid-lot", 76, 369, 0, 0.03],
    ["duane-door", 279, 51, 3.08, 0.1],
    ["hale", -350.17, -13, 0, 0.28],
    ["ramaley", 73, -2.58, -Math.PI / 2, 0.17],
    ["henderson", -163.04, 232, 0, 0.16],
    ["cristol", -82, 96, 3.25, 0.36],
    ["fountain-court", -83.1, 166, -0.89, 0.04],
    ["cristol-court", -89, 162, -1.19, 0.21],
    ["hale-north", -349.5, -96, Math.PI, 0.29],
    ["cheyenne", 258.25, 339, Math.PI, 0.2],
    ["willard", 362, 388.54, -Math.PI / 2, 0.21],
    ["hallett", 502.44, 370, Math.PI, 0.18],
    ["libby", 383.15, 157, Math.PI, 0.22],
    ["libby-south", 366, 254, -0.37, 0.2],
    ["macky-lot", -92, -92, 0.23, 0.055],
    ["university-edge", -278, -212, 0.17, 0.1],
    ["stadium-drive", 310, -216, -1.57, 0.04],
    ["regent-lot", 185, 424, -2.1, 0.06],
    ["euclid-west", -246, 351, 1.52, 0.06],
    ["college-west", -327, 152, 1.52, 0.06],
    ["broadway-crossing", -127, 284, 2.43, 0.04],
    ["norlin-open", -100.75, -1.12, -Math.PI / 2, 0.06],
    ["norlin-mid", -70, -1.12, -Math.PI / 2, 0.06],
    ["norlin-left", -58, -29, -2, 0.19],
    ["norlin-right", -47, 36, -0.84, 0.15],
  ];
  const additions = [
    ...districts,
    ["music-field", 253, 310, 1.57, 0.125],
    ["music-south", 165, 357, 0.1, 0.32],
    ["music-door", 163, 351, 0.03, 0.39],
    ["music-corner", 204, 357, 1.08, 0.22],
    ["farrand-fence", 365, 297, -1.57, 0.16],
    ["farrand-north", 418, 244, Math.PI, 0.2],
    ["woodbury", -122.5, -35, 0.06, 0.2],
    ["guggenheim", -288.3, 93, 0, 0.19],
    ["hellems", -162.57, 73, Math.PI, 0.12],
    ["hellems-court", -162.57, 166, 0, 0.12],
    ["arts", 37, 193, 0.03, 0.27],
    ["museum", 55.6, 178, -0.43, 0.21],
    ["atlas", 77, 87, -2.36, 0.4],
    ["atlas-north", 120, 78, 2.41, 0.37],
    ["case", 45, 219, -2.94, 0.21],
    ["case-south", 43, 308, 0.05, 0.24],
    ["grandview", -272, -202, 1.19, 0.09],
    ["hillside", -93, -229, -0.5, 0.06],
    ["college", -326, 160, 1.83, 0.07],
    ["fourteenth", -353, 245, -3.08, 0.04],
    ["fifteenth", -246, 372, -3.1, 0.03],
    ["south-broadway", 86, 437, 2.52, 0.08],
    ["east-rim", 516, 4, -1.57, 0.04],
    ["engineering", 531, 52, -1.94, 0.1],
    ["leeds", 533, 322, -1.59, 0.09],
    ["koenig", -364, -138, 1.5, 0.08],
    ["umc-left", -78, 264, -0.58, 0.17],
    ["umc-right", -27, 261, 0.76, 0.15],
    ["umc-close", -59, 245, 0, 0.38],
    ["umc-out", -61, 256, Math.PI, 0.1],
  ];
  // Each part of the desktop check gets its own page. `share` is one quarter of a long list.
  async function desktop(part, share) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await ready(page, url);
    const mine = (_, i) => i % 4 === share;
    async function closeCamera() {
      await page.keyboard.press("v");
      await page.waitForFunction(() => window.campusSnapshot().distance < 4.1);
    }
    async function approaches(districtsOnly) {
      const doors = [
        ["university-theatre", -215.49, 32, Math.PI, 45.06],
        ["ekeley", -80.47, 101, 0, 90.37],
        ["ketchum", 105, 69.03, Math.PI / 2, 92.04, "x"],
        ["mckenna", -204, -101.44, Math.PI / 2, -216.89, "x"],
        ["buchanan", -214, 164.88, Math.PI / 2, -225.75, "x"],
        ["muenzinger", 164.87, 44, 0, 30.99],
        ["benson", 441.05, 105, 0, 92.21],
        ["benson-east", 468, 77.54, Math.PI / 2, 456.16, "x"],
        ["benson-north", 440.78, 51, Math.PI, 64.18],
        ["jila", 172, 221.73, -Math.PI / 2, 184.53, "x"],
        ["hale", -350.17, -34, 0, -44.17],
        ["ramaley", 84, -2.58, -Math.PI / 2, 94.47, "x"],
        ["henderson", -163.04, 219, 0, 205.61],
        ["cristol", -79.96, 96, Math.PI, 107.99],
        ["libby", 383.15, 173, Math.PI, 187.01],
        ["willard", 373, 388.54, -Math.PI / 2, 384.99, "x"],
        ["hallett", 502.44, 387, Math.PI, 400.75],
        ["cheyenne", 258.25, 360, Math.PI, 373.01],
        ["trumbo", -89, 154.74, -Math.PI / 2, -79.65, "x"],
        ...(districtsOnly
          ? []
          : [
              ["woodbury", -125.61, -35, 0, -54.7],
              ["guggenheim", -288.3, 90, 0, 73.385],
              ["hellems", -162.57, 77, Math.PI, 109.4],
              ["theatre", -162.57, 169, 0, 150.22],
              ["imig", 159.72, 350, 0, 339.97],
              ["farrand-hall", 364, 298.08, -Math.PI / 2, 377.58, "x"],
              ["atlas", 92.62, 96, Math.PI, 102.42],
              ["case", 41.35, 290, 0, 278.18],
              ["umc", -60.56, 250, 0, 239.76],
              ["rec", 108.39, -81, 0, -97.77],
              ["balch", 250.19, -10, 0, -38.28],
              ["baker", 258.5, 250, 0, 222.26],
              ["c4c", 501.86, 426, Math.PI, 448.33],
            ]),
      ];
      for (const [id, x, z, yaw, end, axis = "z"] of doors.filter(mine)) {
        await visit(page, x, z, yaw, 0.12);
        await page.keyboard.down("Shift");
        await page.keyboard.down("w");
        await page
          .waitForFunction(
            ([axis, target]) => Math.abs(window.campusSnapshot()[axis] - target) < 0.15,
            [axis, end],
            {
              timeout: 14000,
            },
          )
          .catch(async (error) => {
            console.error("Approach", id, await state(page));
            throw error;
          });
        await page.waitForTimeout(300);
        await page.keyboard.up("w");
        await page.keyboard.up("Shift");
        const stop = await state(page);
        console.log("Entry", id, stop.x, stop.z, stop.y);
        assert(Math.abs(stop[axis] - end) < 0.11 && Math.abs(axis === "z" ? stop.x - x : stop.z - z) < 0.25);
        await save(page, "arrival-" + id);
        if (
          [
            "university-theatre",
            "ekeley",
            "ketchum",
            "mckenna",
            "buchanan",
            "muenzinger",
            "benson",
            "benson-east",
            "benson-north",
            "jila",
            "hale",
            "ramaley",
            "henderson",
            "cristol",
            "libby",
            "willard",
            "hallett",
            "cheyenne",
            "c4c",
            "baker",
            "umc",
            "imig",
            "farrand-hall",
            "atlas",
            "case",
          ].includes(id)
        ) {
          await visit(page, stop.x, stop.z, yaw - Math.PI, 0.06, 240);
          await page.keyboard.press("Space");
          await page.waitForFunction(() => window.campusSnapshot().jumpHeight > 0.72);
          standing(await state(page));
          await save(page, "reverse-" + id);
        }
      }
    }
    if (part === "doors") {
      if (process.env.APPROACHES) await page.click("#walk");
      else await closeCamera();
      await approaches(!!process.env.APPROACHES);
      return page.close();
    }
    async function tour() {
      if (await page.locator("#walk").isVisible()) await page.click("#walk");
      await page.waitForSelector("#dragHint", { state: "hidden" });
      await page.mouse.move(1, 1);
      const detailViews = [
        ["university-theatre", -215.49, 24, 3.14, 0.25],
        ["ekeley", -75, 103, 0.35, 0.33],
        ["ekeley-north", -80, 6, Math.PI, 0.16],
        ["ketchum", 116, 69.03, Math.PI / 2, 0.22],
        ["ketchum-north", 54.3, 32, Math.PI, 0.19],
        ["mckenna", -203, -101.44, 1.57, 0.25],
        ["mckenna-south", -241, -81, -0.1, 0.19],
        ["buchanan", -204, 154, 2.0, 0.23],
        ["muenzinger", 164.87, 57, 0, 0.23],
        ["muenzinger-west", 114.5, 43, -0.6, 0.29],
        ["gold", 266, 24, 1.23, 0.21],
        ["gold-south", 226, 47, 0, 0.31],
        ["porter", 144, -61, Math.PI, 0.24],
        ["bioscience", 186, -1, 0.34, 0.36],
        ["benson", 441.05, 116, 0, 0.29],
        ["benson-east", 484, 77.54, Math.PI / 2, 0.17],
        ["benson-north", 440.78, 37, Math.PI, 0.2],
        ["jila", 159, 224, -1.26, 0.25],
        ["jila-east", 236, 137, 1.64, 0.32],
        ["bluff", 196, -243, 0.11, -0.07],
        ["hillside-east", -163, -233, -0.93, 0.035],
        ["se-plan", 427, 439, -2.94, 0.04],
        ["hill-block", -345, 350, 1.55, 0.08],
        ["broadway-south", -14, 449, 3.0, 0.07],
        ["lake-west", -354, -128, 1.67, 0.05],
        ["study", -82, 10, -1.24, -0.08],
        ["west-green", -109, -1.12, Math.PI / 2, 0.01],
        ["east-green", -100.75, -1.12, -Math.PI / 2, 0.06],
        ["farrand-green", 316, 284, -1.75, 0.06],
        ["mckenna-gallery", -218, -123, Math.PI / 2, 0.23],
        ["theatre-arches", -215.49, 29, Math.PI, 0.34],
        ["readers", -79.2, 6.4, -1.95, -0.16],
        ["field-day", 319, 318, 1.65, 0.02],
      ];
      const poses = [
        ["rec", 116, -81, 0.6, 0.11],
        ["rec-front", 106, -85, 0, 0.14],
        ["balch", 250, -6, 0, 0.12],
        ["bronze", 268, 27, 0.24, 0.05],
        ["pool", 77, -103, 0.2, 0.02],
        ["baker-court", 258.5, 241, 0, 0.19],
        ["baker-entry", 258.5, 230, 0, 0.23],
        ["c4c", 496, 427.2, -2.88, 0.31],
        ["c4c-west", 469, 431.5, -2.1, 0.22],
        ["c4c-door", 502, 437, Math.PI, 0.24],
        ["franklin", 495, 30, 0, 0.045],
        ["practice", 511, -37, -0.07, 0.19],
        ["champions", 462, -125, 0.63, 0.32],
        ["broadway", -251, 200, -2.5, 0.05],
        ["hill", -201, 325, 0.6, 0.07],
        ["vac", 36, 184, 0.13, 0.21],
        ["duane", 275, 43, 2.7, 0.39],
        ["gamow", 250, 0, -3.02, 0.36],
        ["ekel", -80, 99, 0, 0.16],
        ["eaton", -82, -22, 0.18, 0.23],
        ["math", 483, 111, -1.57, 0.15],
        ["varsity", -280, -102.32, 1.15034, -0.025],
        ["shore", -285, -145, 2.91, 0.02],
        ["lake", -303, -95, -0.55, -0.03],
        ["sewall", -15, -142, 0, 0.09],
        ["passage", -70, -202.5, -Math.PI / 2, 0],
        ["court", -34, -202.5, -Math.PI / 2, 0.1],
        ["folsom", 336, 79, 0, 0.32],
        ["gates", 336, 45, 0, 0.3],
        ["southwest", 266, 38, -0.67, 0.15],
        ["farrand", 316, 284, -1.75, 0.06],
        ["hall", 370, 301, -Math.PI / 2, 0.13],
        ["macky", -162, -100, 0, 0.21],
        ["umc", -59, 260, 0.1, 0.13],
        ["baker", 258, 245, 0, 0.15],
        ["fountain", -22.6, -158, 0, 0.13],
        ["south-terrace", -62, 250, 0, 0.13],
        ["east-stand", 460, -73, 1.57, 0.32],
        ["north", -57, -70, -2.2, 0.09],
        ["south", -49, 31, -1.3, 0.08],
      ];
      const views = process.env.CAMPUS
        ? detailViews
        : process.env.EXTRA
          ? additions
          : [...poses, ...additions, ...detailViews];
      for (const [id, x, z, yaw, pitch] of views.filter(mine)) {
        const pose = await visit(page, x, z, yaw, pitch);
        console.log(id, pose.x, pose.z, pose.y, pose.draws, pose.triangles);
        await save(page, "walk-" + id);
      }
    }
    // Continuous run on the sidewalk south of Franklin Field. The walker
    // must cross several tree and lighting zones without catching an edge.
    async function avenueRun() {
      await visit(page, 500, 39.5, Math.PI / 2, 0.095);
      await page.keyboard.down("Shift");
      await page.keyboard.down("w");
      await page.waitForFunction(() => window.campusSnapshot().x < 445, null, { timeout: 30000 });
      await save(page, "colorado-avenue");
      await page.waitForFunction(() => window.campusSnapshot().x < 363, null, { timeout: 40000 });
      await page.keyboard.up("w");
      await page.keyboard.up("Shift");
      const avenue = await state(page);
      assert(Math.abs(avenue.z - 39.5) < 1.5 && avenue.x < 363);
      console.log("Colorado Avenue run", avenue.x, avenue.z, avenue.speed);
    }
    if (process.env.DETAIL) {
      await page.click("#walk");
      for (const [id, x, z, yaw, pitch] of [
        ["practice", 511, -37, -0.07, 0.19],
        ["champions", 462, -125, 0.63, 0.32],
        ["franklin", 495, 30, 0, 0.045],
        ["umc", -60.56, 239.77, -Math.PI, 0.06],
        ["baker", 258.5, 222.27, -Math.PI, 0.06],
        ["c4c", 501.86, 448.32, 0, 0.06],
        ["terrace", -62, 250, 0, 0.21],
        ["hill", -251, 200, -2.5, 0.05],
      ]) {
        const pose = await visit(page, x, z, yaw, pitch);
        console.log("Detail", id, pose.x, pose.z, pose.draws, pose.triangles);
        if (["baker", "umc", "c4c"].includes(id)) {
          await page.keyboard.press("Space");
          await page.waitForFunction(() => window.campusSnapshot().jumpHeight > 0.72);
        }
        await save(page, id);
      }
      return page.close();
    }
    if (process.env.PROFILE || process.env.UMC || process.env.QUAD) {
      await page.click("#walk");
      const routes = process.env.QUAD
        ? Array.from({ length: 4 }, (_, i) => ["quad-" + (i + 1), -100.75, -1.12, -Math.PI / 2, 0.06])
        : process.env.UMC
          ? Array.from({ length: 4 }, (_, i) => ["umc-" + (i + 1), -53, 272, 0.26, 0.155])
          : [
              ["quad", -100.75, -1.12, -Math.PI / 2, 0.06],
              ["west", -44, -1, 1.57, 0.075],
              ["lake", -280, -102.32, 1.15034, -0.025],
              ["field", 316, 284, -1.75, 0.06],
              ["stadium", 336, 79, 0, 0.32],
              ["mall", -53, 272, 0.26, 0.155],
            ];
      for (const [id, x, z, yaw, pitch] of routes) {
        const pose = await visit(page, x, z, yaw, pitch, 240);
        await save(page, "profile-" + id);
        await page.keyboard.down("Shift");
        await page.keyboard.down("w");
        const sample = await page.evaluate(
          () =>
            new Promise((resolve) => {
              const start = performance.now(),
                times = [],
                tris = [];
              let last = start;
              function frame(now) {
                if (now > last) times.push(now - last);
                last = now;
                tris.push(window.campusSnapshot().triangles);
                if (now - start < 5000) return requestAnimationFrame(frame);
                times.sort((a, b) => a - b);
                resolve({
                  frames: times.length,
                  ms: Math.round(now - start),
                  median: times[Math.floor(times.length * 0.5)],
                  p95: times[Math.floor(times.length * 0.95)],
                  p99: times[Math.floor(times.length * 0.99)],
                  over33: times.filter((v) => v > 33).length,
                  meanTriangles: Math.round(tris.reduce((a, b) => a + b) / tris.length),
                });
              }
              requestAnimationFrame(frame);
            }),
        );
        await page.keyboard.up("w");
        await page.keyboard.up("Shift");
        const end = await state(page);
        if (process.env.UMC) {
          assert(Math.hypot(end.x - x, end.z - z) > 23 && end.z > 239);
          await save(page, "arrival-" + id);
        }
        console.log(
          id,
          JSON.stringify({
            draws: pose.draws,
            triangles: pose.triangles,
            ...sample,
            metres: +Math.hypot(end.x - x, end.z - z).toFixed(1),
          }),
        );
      }
      return page.close();
    }
    if (part === "tour") {
      await tour();
      return page.close();
    }
    if (part === "avenue") {
      await closeCamera();
      await avenueRun();
      await page.goto(url + "?shot=west");
      await page.waitForFunction(() => window.__campusReady);
      await save(page, "west");
      return page.close();
    }
    const initial = await state(page);
    console.log("Start", initial);
    standing(initial, -100.75, -1.12);
    assert(initial.x === -100.75);
    assert.equal(await page.title(), "CU Boulder Sim");
    assert.match(await page.locator(".brand").textContent(), /CU Boulder Sim/);
    assert.equal(await page.locator(".brand small").textContent(), "By Jack Long");
    await save(page, "start");
    await guideControls(page);
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    const timing = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const times = [];
          let last = performance.now();
          const start = last;
          function sample(now) {
            if (now > last) times.push(now - last);
            last = now;
            if (now - start < 2400) return requestAnimationFrame(sample);
            times.sort((a, b) => a - b);
            resolve({
              frames: times.length,
              elapsed: Math.round(now - start),
              median: times[Math.floor(times.length * 0.5)],
              p95: times[Math.floor(times.length * 0.95)],
              p99: times[Math.floor(times.length * 0.99)],
            });
          }
          requestAnimationFrame(sample);
        }),
    );
    console.log("Moving frame intervals (ms)", timing);
    await page.waitForFunction(() => window.campusSnapshot().x > -87);
    assert((await state(page)).speed > 5);
    assert((await meters(page)) < 62);
    await save(page, "run");
    await page.waitForFunction(() => window.campusSnapshot().x > -39);
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
    await page.waitForFunction(() => window.campusSnapshot().speed === 0);
    const foot = await state(page);
    await save(page, "steps");
    await page.keyboard.down("w");
    await page.waitForSelector('#destinationGuide[data-state="arrived"]', { timeout: 10000 });
    await save(page, "arrived");
    await page.waitForFunction(() => window.campusSnapshot().x > -27.41);
    await page.keyboard.up("w");
    await page.waitForFunction(() => window.campusSnapshot().speed === 0);
    const door = await state(page);
    console.log("Approach", foot.x, foot.y, "Door", door.x, door.y);
    assert(Math.abs(door.x + 27.39) < 0.02 && door.y - foot.y > 1);
    await save(page, "door");
    await page.waitForSelector("#destinationGuide", { state: "hidden", timeout: 6000 });
    console.log("Norlin walk, distance and arrival passed.");
    if (process.env.GUIDE_ONLY) return page.close();
    await page.keyboard.press("m");
    await page.waitForSelector("#plan");
    await save(page, "map");
    await page.fill("#lookup", "UMC");
    await page.waitForFunction(() =>
      document.querySelector("#mapLabel").textContent.includes("University Memorial Center"),
    );
    await save(page, "lookup");
    const codes = require("../data/processed/boulder/codes.json");
    const misses = await page.evaluate((entries) => {
      const field = document.querySelector("#lookup");
      return entries.filter(([code, name]) => {
        field.value = code.toLowerCase();
        field.dispatchEvent(new Event("input"));
        return document.querySelector("#matches button")?.textContent !== name;
      });
    }, Object.entries(codes));
    assert.deepEqual(misses, []);
    console.log("Building code lookups", Object.keys(codes).length);
    for (const [term, name] of [
      ["Varsity Bridge", "Varsity Lake"],
      ["Sewall Hall", "Sewall Hall"],
      ["stadium", "Folsom Field"],
      ["Farrand Field", "Farrand Field"],
      ["CINC", "Center for Innovation and Creativity"],
      ["ECOT", "Engineering Center Office Tower"],
      ["SEEC", "Sustainability, Energy and Environment Community"],
      ["Williams Village East", "Onizuka Hall"],
      ["C4C", "Center for Community"],
      ["Rec Center", "CU Student Recreation Center"],
      ["Buff Pool", "Buff Pool"],
      ["bronze", "Monarch of the Plains"],
      ["Gamow", "Duane Physics"],
      ["Franklin", "Franklin Field"],
      ["VAC", "Visual Arts Complex"],
      ["Balch", "Balch Fieldhouse"],
      ["LASP", "Duane D-Wing"],
      ["Mary Rippon", "Mary Rippon Outdoor Theatre"],
      ["Warner Imig", "Imig Music"],
      ["CASE", "The Center for Academic Success"],
      ["ATLAS", "ATLAS Center"],
      ["Guggenheim", "Guggenheim Geography"],
      ["Farrand Hall", "Farrand Hall"],
      ["Trumbo", "Dalton Trumbo Fountain Court"],
      ["Cheyenne-Arapaho", "Cheyenne Arapaho Hall"],
      ["HEND", "Museum of Natural History"],
      ["Ramaley Hall", "Ramaley Biology"],
      ["Koenig", "Koenig Alumni Center"],
      ["University Theatre", "University Theatre"],
      ["Ekeley", "Ekeley Sciences Building"],
      ["Ketchum", "Ketchum Arts and Sciences"],
      ["McKenna", "McKenna Languages"],
      ["Buchanan", "Lucile Berkeley Buchanan"],
      ["JILA", "Joint Institute for Lab Astrophysics"],
      ["Porter", "Porter Biosciences"],
      ["Muenzinger", "Muenzinger Psychology"],
      ["Gold", "Gold Biosciences"],
      ["Benson", "Benson Earth Sciences"],
    ]) {
      await page.fill("#lookup", term);
      const result = await page.locator("#mapLabel").textContent();
      assert(result.includes(name), term + " matched " + result);
    }
    await page.fill("#lookup", "");
    assert.equal(await page.locator("#stops button").count(), stops.length);
    for (const [i, [id]] of stops.entries()) {
      if (i) await page.click("#map");
      await goToStop(page, i);
      await save(page, id);
      console.log(id, await page.locator("#place").textContent());
    }
    await page.click("#map");
    // The last stop is in the northern research district. Return to the core map.
    await page.locator("#stops button").first().click();
    await page.click("#map");
    const box = await page.locator("#plan").boundingBox();
    await page.mouse.click(
      box.x + (box.width * (530 - 134 * 1.06)) / 1060,
      box.y + (box.height * (480 - 112 * 1.06)) / 960,
    );
    assert.equal(await page.locator("#place").textContent(), "Norlin Library");
    await page.keyboard.press("v");
    await page.waitForFunction(() => window.campusSnapshot().distance < 4.1);
    await save(page, "close");
    await page.keyboard.press("r");
    await page.waitForFunction(() => window.campusSnapshot().distance > 6);
    await page.mouse.move(520, 380);
    await page.mouse.down();
    await page.mouse.move(650, 410);
    await page.mouse.up();
    assert(Math.abs((await state(page)).yaw - initial.yaw) > 0.2);
    await page.keyboard.press("Space");
    await page.waitForFunction(() => window.campusSnapshot().jumpHeight > 0.5);
    await page.waitForFunction(() => !window.campusSnapshot().airborne);
    await page.keyboard.press("r");
    await page.keyboard.press("p");
    await page.waitForSelector("#save");
    assert(
      await page
        .locator("#save")
        .evaluate((e) => e.href.startsWith("data:image/png") && e.href.length > 100000),
    );
    await save(page, "postcard");
    const downloadPromise = page.waitForEvent("download");
    await page.click("#save");
    const download = await downloadPromise;
    assert.equal(download.suggestedFilename(), "CU Boulder Sim - Norlin Quad.png");
    await download.saveAs(path.join(output, "postcard.png"));
    await page.click("#resume");
    await page.click("#help");
    await save(page, "controls");
    await page.click("#viewMode");
    await page.waitForFunction(() => window.campusSnapshot().distance < 4.1);
    await norlin(page, "");
    await crossings(page);
    await visit(page, 336, 46, 0, 0.18);
    await page.keyboard.down("Shift");
    await page.keyboard.down("w");
    await page.waitForFunction(() => window.campusSnapshot().z < 35.5, null, { timeout: 12000 });
    await page.waitForTimeout(360);
    await page.keyboard.up("w");
    await page.keyboard.up("Shift");
    const barrier = await state(page);
    assert(barrier.z > 34.8 && barrier.z < 35.5);
    console.log("Stadium stop", barrier.x, barrier.z);
    await page.close();
    console.log("Desk movement, zoom, jump, collision, map search and postcard passed.");
  }
  async function phoneCheck() {
    assert(fs.existsSync(snapshot));
    const phone = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    await phone.route(/^https?:/, (route) => route.abort());
    phone.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await ready(phone, pathToFileURL(path.resolve(snapshot)).href);
    assert.equal(await phone.title(), "CU Boulder Sim");
    await save(phone, "phone");
    await phone.tap("#walk");
    await phone.tap("#jump");
    await phone.waitForFunction(() => window.campusSnapshot().jumpHeight > 0.42);
    await save(phone, "phone-jump");
    await phone.waitForFunction(() => !window.campusSnapshot().airborne);
    await pin(phone, "CASE", true);
    await save(phone, "phone-guide");
    await phone.tap("#clearDestination");
    assert(await phone.isHidden("#destinationGuide"));
    await pin(phone, "Norlin Library", true);
    await phone.keyboard.down("w");
    await phone.waitForFunction(() => window.campusSnapshot().x > -98);
    await phone.keyboard.up("w");
    assert((await meters(phone)) < 73);
    await phone.tap("#map");
    await save(phone, "phone-map");
    const fit = await phone.locator("#panel").evaluate((e) => [e.scrollHeight, e.clientHeight]);
    console.log("Portrait map content, available", fit);
    assert(fit[0] <= fit[1] + 1);
    assert.equal(await phone.locator("#stops button").count(), stops.length);
    await goToStop(phone, 1, true);
    assert.equal((await state(phone)).x, -61);
    assert(await phone.locator("#destinationGuide").evaluate((el) => el.hidden));
    console.log("Offline touch pin, cancel, movement and quick jump passed.");
    await phone.keyboard.down("w");
    await phone.waitForFunction(() => window.campusSnapshot().x > -60);
    await phone.keyboard.up("w");
    await norlin(phone, "phone-");
    for (let i = 6; i < 12; i++) {
      await phone.tap("#map");
      await goToStop(phone, i, true);
      await save(phone, "phone-" + stops[i][0]);
    }
    await phone.close();
    console.log("Offline phone controls and movement passed.");
  }
  const quarters = (part) => [0, 1, 2, 3].map((share) => () => desktop(part, share));
  const { env } = process;
  const jobs = [];
  if (env.PHONE_ONLY) jobs.push(phoneCheck);
  else if (env.APPROACHES) jobs.push(...quarters("doors"));
  else if (env.DETAIL || env.PROFILE || env.UMC || env.QUAD) jobs.push(desktop);
  else if (env.TOUR || env.EXTRA) jobs.push(...quarters("tour"));
  else if (env.GUIDE_ONLY) jobs.push(desktop);
  else {
    jobs.push(desktop, ...quarters("doors"), () => desktop("avenue"));
    if (!env.SKIP_TOUR) jobs.push(...quarters("tour"));
    jobs.push(phoneCheck);
  }
  await together(jobs);
  assert.deepEqual(errors, []);
}

(async () => {
  const output = path.resolve(process.argv[2] || "checks.local");
  fs.mkdirSync(output, { recursive: true });
  freshBuild();
  const { preview } = await import("vite");
  // Vite takes the next free port when another run holds this one.
  const server = await preview({ preview: { host: "127.0.0.1", port: 5187, open: false } });
  let browser;
  try {
    browser = await webkit.launch({ headless: true, timeout: 90000 });
    await verify(browser, server.resolvedUrls.local[0], output);
    console.log("No WebKit errors.", output);
  } finally {
    await browser?.close();
    server.httpServer.closeAllConnections();
    server.httpServer.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
