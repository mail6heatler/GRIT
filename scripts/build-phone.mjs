// Builds www/, the web files the Android app loads: the one-page app plus its libraries and
// fonts copied in locally, so the app works at zero signal (a locked decision in CLAUDE.md).
//
// The page itself is phone/index.html. It is plain HTML + Vue from a <script> tag — no
// bundler, no JSX, no TypeScript — so this script only copies and swaps text.
//
// usage: npm run build:phone   (build:apk runs it, then cap sync + Gradle in CI)
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const www = "www";
rmSync(www, { recursive: true, force: true });
mkdirSync(`${www}/vendor`, { recursive: true });
mkdirSync(`${www}/fonts`, { recursive: true });

// libraries
cpSync("node_modules/vue/dist/vue.global.prod.js", `${www}/vendor/vue.global.prod.js`);
cpSync("node_modules/gsap/dist/gsap.min.js", `${www}/vendor/gsap.min.js`);
cpSync("node_modules/canvas-confetti/dist/confetti.browser.js", `${www}/vendor/confetti.browser.js`);

// fonts (Bengali + Latin subsets of the weights the page uses)
const FONTS = {
  "anek-bangla": [500, 600, 700, 800],
  "hind-siliguri": [400, 500, 600, 700],
  "baloo-da-2": [600, 700, 800],
};
let fontCss = "";
for (const [name, weights] of Object.entries(FONTS)) {
  const dir = `node_modules/@fontsource/${name}`;
  cpSync(`${dir}/files`, `${www}/fonts/${name}/files`, { recursive: true });
  for (const w of weights) {
    for (const subset of ["bengali", "latin"]) {
      const f = `${dir}/${subset}-${w}.css`;
      if (existsSync(f)) fontCss += readFileSync(f, "utf8").replaceAll("./files/", `${name}/files/`) + "\n";
    }
  }
}
writeFileSync(`${www}/fonts/fonts.css`, fontCss);

// page
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const repo = process.env.GITHUB_REPOSITORY ?? "mail6heatler/GRIT";
// The app has no server of its own: it asks the website for the newest release.
const apiOrigin = process.env.GRIT_API_ORIGIN ?? "https://grit-pink.vercel.app";

let html = readFileSync("phone/index.html", "utf8");
const swap = (from, to) => {
  if (!html.includes(from)) throw new Error("Not found in page: " + from);
  html = html.replaceAll(from, to);
};

// The rules that decide whether a release is offered live in one file, so the page and
// src/lib/phoneUpdate.test.ts cannot drift apart. The page is a classic script, so the
// module keywords come off on the way in.
const inject = (file) => {
  const src = readFileSync(file, "utf8").replace(/^export (function|const) /gm, "$1 ").trim();
  swap(`/* @inject ${file} */`, `// --- from ${file} (tested) ---\n${src}\n// --- end of ${file} ---`);
};
inject("phone/update-rules.js");
inject("phone/grit-import.js");
swap("https://cdn.jsdelivr.net/npm/vue@3.4.21/dist/vue.global.prod.js", "vendor/vue.global.prod.js");
swap("https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js", "vendor/gsap.min.js");
swap("https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.2/dist/confetti.browser.js", "vendor/confetti.browser.js");
html = html.replace(/<link[^>]*fonts\.googleapis\.com\/css2[^>]*>/, '<link href="fonts/fonts.css" rel="stylesheet">');
html = html.replace(/<link rel="preconnect"[^>]*>\s*/g, "");

// What the updater needs, stamped in at build time: without GRIT_VERSION it does not run at
// all, which is what keeps the update box out of the website.
const stamp =
  `<script>window.GRIT_VERSION=${JSON.stringify(pkg.version)};` +
  `window.GRIT_API_ORIGIN=${JSON.stringify(apiOrigin)};` +
  `window.GRIT_REPO=${JSON.stringify(repo)};</script>`;
html = html.replace("</head>", `${stamp}\n</head>`);
writeFileSync(`${www}/index.html`, html);

// A release the app cannot read is a release nobody gets, so fail the build rather than ship
// a page with no version in it.
if (!html.includes("window.GRIT_VERSION")) throw new Error("The version was not stamped into the page");
console.log(`www/ ready — GRIT ${pkg.version}, updates from ${apiOrigin} and ${repo}`);
