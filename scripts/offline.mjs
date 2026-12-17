// Package the Vite output for file:// and check the static build at the same time.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const read = (file) => readFileSync(join("dist", file), "utf8");
const html = read("index.html");
const output = "CU Boulder Sim.html";
const media = {
  "./textures/grass.webp": "image/webp",
  "./textures/paving.webp": "image/webp",
  "./textures/sky.webp": "image/webp",
  "./terrain/front-range.png": "image/png",
};

// Accept only the expected relative Vite entries. A second chunk or an absolute
// URL can work on a dev server while failing from a subdirectory or file://.
function entry(pattern, description) {
  const matches = [...html.matchAll(pattern)];
  assert.equal(matches.length, 1, "Expected one relative " + description);
  return matches[0];
}
const [script, jsPath] = entry(
  /<script type="module"[^>]*src="(\.\/assets\/[\w.-]+\.js)"[^>]*><\/script>/g,
  "module",
);
const [style, cssPath] = entry(
  /<link rel="stylesheet"[^>]*href="(\.\/assets\/[\w.-]+\.css)"[^>]*>/g,
  "stylesheet",
);
const js = read(jsPath);
const css = read(cssPath);
assert.doesNotMatch(css, /@import\b|url\s*\(/i, "Handle CSS dependencies before packaging");
for (const file of ["THIRD_PARTY.md", "node_modules/three/LICENSE"]) {
  assert(js.includes(readFileSync(file, "utf8").trim()), "Missing bundle notice from " + file);
}

// A new public asset or generated chunk needs a packaging decision.
const expected = ["./index.html", jsPath, cssPath, "./mark.svg", ...Object.keys(media)];
const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((item) => item.isFile())
  .map((item) => "./" + relative("dist", join(item.parentPath, item.name)).split(sep).join("/"))
  .filter((file) => file !== "./" + output);
assert.deepEqual(files.sort(), expected.sort(), "Unexpected or missing static files");

function embed(file, mime) {
  const bytes = readFileSync(join("dist", file));
  assert(bytes.length && bytes.equals(readFileSync(join("public", file))), "Invalid build asset " + file);
  return "data:" + mime + ";base64," + bytes.toString("base64");
}
const assets = {};
for (const [file, mime] of Object.entries(media)) assets[file] = embed(file, mime);

// Check resource tags before inserting the script. Attribution hyperlinks are
// regular user-initiated links and do not fetch anything at startup.
const shell = html.replaceAll("./mark.svg", embed("./mark.svg", "image/svg+xml"));
const markup = shell.replace(script, "").replace(style, "");
assert.doesNotMatch(markup, /<(?!a\b)[\w-]+\b[^>]*\s(?:href|src|srcset)\s*=\s*(?!["']data:)/i);
const page = shell
  .replace(style, () => "<style>" + css + "</style>")
  .replace(
    script,
    () =>
      '<script type="application/json" id="local-assets">' +
      JSON.stringify(assets) +
      '</script><script type="module">' +
      js.replace(/<\/script/gi, "<\\/script") +
      "</script>",
  );
writeFileSync(join("dist", output), page);
assert.equal(read(output) === page, true, "Standalone file verification failed");
console.log("Verified relative static files and embedded notices, JS, CSS and images in dist/" + output);
