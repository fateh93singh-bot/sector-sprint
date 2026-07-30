import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const bbox = [30.734, 76.783, 30.764, 76.827];
const origin = { lat: 30.7442, lon: 76.8063 };
const query = `
[out:json][timeout:120];
(
  way["highway"~"primary|secondary|tertiary|residential|pedestrian|cycleway"](${bbox.join(",")});
  way["natural"="water"](${bbox.join(",")});
);
out tags geom;
`;

const endpoints = [
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass.nchc.org.tw/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter"
];

let payload;
for (const endpoint of endpoints) {
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded;charset=UTF-8",
        "accept": "application/json",
        "user-agent": "SectorSprintMapBuilder/0.2"
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(45000)
    });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    payload = await response.json();
    break;
  } catch (error) {
    console.warn(`Map download failed at ${endpoint}: ${error.message}`);
  }
}

if (!payload) throw new Error("Unable to download OpenStreetMap data.");

const metersPerLon = 111320 * Math.cos(origin.lat * Math.PI / 180);
function point({ lat, lon }) {
  return [
    Math.round((lon - origin.lon) * metersPerLon * 10) / 10,
    Math.round((origin.lat - lat) * 111320 * 10) / 10
  ];
}

const roadWidths = {
  primary: 13, secondary: 11, tertiary: 9, residential: 6.5,
  unclassified: 6, pedestrian: 4, footway: 2.2, cycleway: 2.2
};
const roads = [];
const buildings = [];
const waters = [];

for (const element of payload.elements) {
  if (!element.geometry?.length) continue;
  const tags = element.tags || {};
  if (tags.highway && roadWidths[tags.highway]) {
    const points = element.geometry.map(point);
    if (points.length > 1) {
      roads.push({
        id: element.id,
        type: tags.highway,
        name: tags.name || "",
        width: roadWidths[tags.highway],
        points
      });
    }
    continue;
  }

  if (tags.natural === "water") {
    const points = element.geometry.map(point);
    if (points.length > 3) waters.push({ name: tags.name || "", points });
    continue;
  }

  if (tags.building && buildings.length < 900) {
    const points = element.geometry.map(point);
    const xs = points.map(item => item[0]);
    const zs = points.map(item => item[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    const width = maxX - minX;
    const depth = maxZ - minZ;
    if (width > 3 && depth > 3 && width < 180 && depth < 180) {
      const levels = Number.parseInt(tags["building:levels"] || "", 10);
      buildings.push({
        x: Math.round((minX + maxX) * 5) / 10,
        z: Math.round((minZ + maxZ) * 5) / 10,
        width: Math.round(width * 10) / 10,
        depth: Math.round(depth * 10) / 10,
        height: Number.isFinite(levels) ? Math.min(45, 3.2 * levels) : 5 + (element.id % 5) * 2.8,
        kind: tags.building
      });
    }
  }
}

const map = {
  attribution: "Map data © OpenStreetMap contributors, ODbL 1.0",
  origin,
  bounds: bbox,
  roads,
  buildings,
  waters,
  landmarks: [
    { id: "sukhna", name: "SUKHNA LAKE", lat: 30.7421, lon: 76.8188 },
    { id: "sector1", name: "SECTOR 1", lat: 30.7595, lon: 76.8072 },
    { id: "sector3", name: "SECTOR 3", lat: 30.7531, lon: 76.7876 },
    { id: "sector4", name: "SECTOR 4", lat: 30.7480, lon: 76.7972 },
    { id: "sector5", name: "SECTOR 5", lat: 30.7414, lon: 76.8010 },
    { id: "sector8", name: "SECTOR 8", lat: 30.7392, lon: 76.7915 },
    { id: "rock", name: "ROCK GARDEN", lat: 30.7525, lon: 76.8055 },
    { id: "capitol", name: "CAPITOL COMPLEX", lat: 30.7564, lon: 76.8068 }
  ].map(item => ({ ...item, point: point(item) }))
};

const output = resolve("docs", "data", "chandigarh-map.json");
await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify(map));
console.log(`Wrote ${output}`);
console.log(`${roads.length} roads, ${buildings.length} buildings, ${waters.length} water polygons`);
