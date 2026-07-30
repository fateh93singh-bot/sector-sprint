import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const sharedFiles = [
  "index.html",
  "style.css",
  "game.js",
  "assets/sukhna-lake-runner.png",
  "data/chandigarh-map.json"
];
const sourceRoot = resolve("docs");
const iosRoot = resolve("ios", "App", "App", "public");

function digest(contents) {
  return createHash("sha256").update(contents).digest("hex");
}

const mismatches = [];

for (const file of sharedFiles) {
  const [source, ios] = await Promise.all([
    readFile(resolve(sourceRoot, file)),
    readFile(resolve(iosRoot, file))
  ]);

  if (digest(source) !== digest(ios)) mismatches.push(file);
}

if (mismatches.length) {
  console.error(`iOS is out of sync: ${mismatches.join(", ")}`);
  console.error("Run: pnpm sync:stores");
  process.exit(1);
}

console.log("Web, Android source, and iOS assets are synchronized.");
