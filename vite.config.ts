import { readFileSync } from "node:fs";
import { defineConfig } from "vite";

function credits() {
  const sources = ["THIRD_PARTY.md", "node_modules/three/LICENSE"];
  const notices = sources.map((file) => readFileSync(file, "utf8").trim()).join("\n\n");
  if (notices.includes("*/")) throw new Error("Unexpected comment terminator in asset credits");
  return "/*!\n" + notices + "\n*/";
}

export default defineConfig({
  base: "./",
  server: { host: "127.0.0.1", port: 5173 },
  build: {
    target: "es2022",
    // Both delivery formats use a single module. No preload runtime is needed.
    modulePreload: false,
    rollupOptions: { output: { banner: credits } },
  },
});
