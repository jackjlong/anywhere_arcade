// Bundle the production build into a double-clickable local HTML snapshot.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const read = (asset) => readFileSync(join("dist", asset), "utf8");
const embed = (asset, type) => "data:" + type + ";base64," + readFileSync(join("dist", asset)).toString("base64");
const html = read("index.html");
const assets = {
  "./textures/grass.webp": embed("textures/grass.webp", "image/webp"),
  "./textures/paving.webp": embed("textures/paving.webp", "image/webp"),
  "./textures/sky.webp": embed("textures/sky.webp", "image/webp"),
  "./terrain/front-range.png": embed("terrain/front-range.png", "image/png"),
};
const script = /<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/;
const style = /<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/;
if (!script.test(html) || !style.test(html)) throw new Error("Expected one Vite bundle and stylesheet");
const page = html
  .replaceAll("./mark.svg", embed("mark.svg", "image/svg+xml"))
  .replace(style, (_, file) => "<style>" + read(file) + "</style>")
  .replace(
    script,
    (_, file) =>
      '<script type="application/json" id="local-assets">' +
      JSON.stringify(assets) +
      '</script><script type="module">' +
      read(file).replace(/<\/script/gi, "<\\/script") +
      "</script>",
  );
writeFileSync("dist/CU Boulder Sim.html", page);
console.log("Offline copy saved to dist/CU Boulder Sim.html");
