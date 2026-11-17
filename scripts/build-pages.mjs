import { readFile, mkdir, writeFile } from "node:fs/promises";
const manifest = [
  ["index.html", "text/html; charset=utf-8"],
  ["styles.css", "text/css; charset=utf-8"],
  ["core.mjs", "text/javascript; charset=utf-8"],
  ["app.mjs", "text/javascript; charset=utf-8"],
  ["src/services/api.mjs", "text/javascript; charset=utf-8"],
  ["src/services/assistant.mjs", "text/javascript; charset=utf-8"],
  ["src/ui/chart.mjs", "text/javascript; charset=utf-8"],
  ["robots.txt", "text/plain; charset=utf-8"],
  ["sitemap.xml", "application/xml; charset=utf-8"]
];
const files = {};
for (const [path, type] of manifest) files["/" + path] = {type, body: await readFile(path, "utf8")};
const source = await readFile("_worker.js", "utf8");
if (!source.includes("SAANSSETU_STATIC_FILES")) throw new Error("Worker missing static bundle handler");
await mkdir("dist", {recursive:true});
await writeFile("dist/_worker.js", "const SAANSSETU_STATIC_FILES = Object.freeze(" + JSON.stringify(files) + ");\n" + source);
console.log("Built SaansSetu self-contained Pages worker with", manifest.length, "static assets");
