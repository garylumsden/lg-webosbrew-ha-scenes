import { build } from "esbuild";
import { cpSync, readFileSync, rmSync } from "node:fs";
import { iconCodepoints } from "./icon-codepoints.ts";
import type { IconMeta } from "./icon-codepoints.ts";
import { loadConfig } from "./load-config.ts";

// The fonts come from pinned packages. Their licences (OFL, and Apache-2.0 for the icon font) ask that the
// licence text travels with the font.
const FONT_FILES = [
  ["@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2", "fraunces.woff2"],
  ["@fontsource-variable/fraunces/LICENSE", "fraunces-LICENSE.txt"],
  ["@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2", "figtree.woff2"],
  ["@fontsource-variable/figtree/LICENSE", "figtree-LICENSE.txt"],
  ["@mdi/font/fonts/materialdesignicons-webfont.woff2", "materialdesignicons.woff2"],
  ["@mdi/font/LICENSE", "materialdesignicons-LICENSE.txt"],
];
// The icon set's own list of names and codepoints, from the package with the same version as the icon font.
const ICON_META_PATH = "node_modules/@mdi/svg/meta.json";

const outDir = "dist";

// The TV runs Chromium 68 and loads the app from disk, where module scripts fail.
// So the app is one classic script for that browser.
const config = loadConfig();
const iconMeta: IconMeta[] = JSON.parse(readFileSync(ICON_META_PATH, "utf8"));

rmSync(outDir, { recursive: true, force: true });
cpSync("app", outDir, { recursive: true });
for (const [packagePath, fileName] of FONT_FILES) {
  cpSync(`node_modules/${packagePath}`, `${outDir}/assets/fonts/${fileName}`);
}

await build({
  entryPoints: ["src/main.ts"],
  bundle: true,
  format: "iife",
  target: "chrome68",
  outfile: `${outDir}/app.js`,
  define: {
    __APP_CONFIG__: JSON.stringify(config),
    // A JSON text inside the script: the engine reads one long string faster than one large object.
    __ICON_CODEPOINTS_JSON__: JSON.stringify(JSON.stringify(iconCodepoints(iconMeta))),
  },
});

console.log(`Built ${outDir}/ for Chromium 68.`);
