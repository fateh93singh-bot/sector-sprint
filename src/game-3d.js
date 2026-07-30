import * as THREE from "three";
import chandigarhMap from "../docs/data/chandigarh-map.json";

const canvas = document.getElementById("gameCanvas");
const loadingScreen = document.getElementById("loadingScreen");
const loadingText = document.getElementById("loadingText");
const startButton = document.getElementById("startButton");
const hud = document.getElementById("hud");
const mapCard = document.getElementById("mapCard");
const mobileControls = document.getElementById("mobileControls");
const locationName = document.getElementById("locationName");
const streetName = document.getElementById("streetName");
const coinCount = document.getElementById("coinCount");
const toast = document.getElementById("toast");
const miniMap = document.getElementById("miniMap");
const mapContext = miniMap.getContext("2d");

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance"
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#8db9d7");
scene.fog = new THREE.FogExp2("#afc7d1", 0.00032);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, .1, 6500);
const timer = new THREE.Timer();
timer.connect(document);
const world = new THREE.Group();
scene.add(world);

const hemi = new THREE.HemisphereLight("#d9efff", "#54613d", 2.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight("#fff0d1", 3.5);
sun.position.set(-500, 850, 420);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -250;
sun.shadow.camera.right = 250;
sun.shadow.camera.top = 250;
sun.shadow.camera.bottom = -250;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 1800;
sun.shadow.bias = -.00035;
scene.add(sun);

const keys = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  run: false
};
const playerState = {
  heading: Math.PI,
  cameraYaw: 0,
  cameraPitch: .22,
  moving: false,
  coins: 0,
  started: false,
  lastSafe: new THREE.Vector3()
};

let mapData;
let player;
let playerParts;
let lake;
let lakeCenter;
let lakeRadius;
let roadMeshes = [];
let npcs = [];
let coins = [];
let namedRoads = [];
let toastTimer;
let locationTimer = 0;
let mapTimer = 0;
let dragStart = null;

function localPoint(lat, lon) {
  const metersPerLon = 111320 * Math.cos(mapData.origin.lat * Math.PI / 180);
  return new THREE.Vector3(
    (lon - mapData.origin.lon) * metersPerLon,
    0,
    (mapData.origin.lat - lat) * 111320
  );
}

function seeded(value) {
  const x = Math.sin(value * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function material(color, roughness = .78, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function addGround() {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(7000, 6000),
    material("#668d53", .98)
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(-350, -.11, 0);
  ground.receiveShadow = true;
  world.add(ground);

  const cityPark = new THREE.Mesh(
    new THREE.CircleGeometry(1150, 96),
    material("#739b5e", 1)
  );
  cityPark.rotation.x = -Math.PI / 2;
  cityPark.position.set(850, -.06, 120);
  world.add(cityPark);
}

function roadGeometry(roads, widthScale = 1) {
  const positions = [];
  const indices = [];
  for (const road of roads) {
    const width = road.width * widthScale;
    for (let i = 1; i < road.points.length; i++) {
      const [ax, az] = road.points[i - 1];
      const [bx, bz] = road.points[i];
      const dx = bx - ax;
      const dz = bz - az;
      const length = Math.hypot(dx, dz);
      if (length < .4 || length > 500) continue;
      const px = -dz / length * width * .5;
      const pz = dx / length * width * .5;
      const base = positions.length / 3;
      positions.push(
        ax + px, .01, az + pz,
        ax - px, .01, az - pz,
        bx - px, .01, bz - pz,
        bx + px, .01, bz + pz
      );
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addRoads() {
  const vehicleRoads = mapData.roads.filter(road =>
    ["primary", "secondary", "tertiary", "residential", "unclassified"].includes(road.type)
  );
  const paths = mapData.roads.filter(road =>
    ["pedestrian", "footway", "cycleway"].includes(road.type)
  );
  const road = new THREE.Mesh(roadGeometry(vehicleRoads), material("#343941", .94));
  road.receiveShadow = true;
  road.position.y = .02;
  world.add(road);
  roadMeshes.push(road);

  const path = new THREE.Mesh(roadGeometry(paths, 1.3), material("#c9bda6", .98));
  path.receiveShadow = true;
  path.position.y = .035;
  world.add(path);
  roadMeshes.push(path);

  addRoadMarkings(vehicleRoads.filter(road =>
    ["primary", "secondary", "tertiary"].includes(road.type)
  ));
  namedRoads = mapData.roads.filter(road => road.name);
}

function addRoadMarkings(roads) {
  const positions = [];
  const indices = [];
  for (const road of roads) {
    for (let i = 1; i < road.points.length; i++) {
      const [ax, az] = road.points[i - 1];
      const [bx, bz] = road.points[i];
      const dx = bx - ax;
      const dz = bz - az;
      const length = Math.hypot(dx, dz);
      if (length < 8 || length > 450) continue;
      const ux = dx / length;
      const uz = dz / length;
      const px = -uz * .12;
      const pz = ux * .12;
      for (let d = 4; d < length; d += 13) {
        const end = Math.min(length, d + 5);
        const x1 = ax + ux * d;
        const z1 = az + uz * d;
        const x2 = ax + ux * end;
        const z2 = az + uz * end;
        const base = positions.length / 3;
        positions.push(
          x1 + px, .07, z1 + pz, x1 - px, .07, z1 - pz,
          x2 - px, .07, z2 - pz, x2 + px, .07, z2 + pz
        );
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  const markings = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: "#e8e4d6" }));
  world.add(markings);
}

function addLake() {
  lakeCenter = localPoint(30.7427, 76.8250);
  lakeRadius = { x: 760, z: 300, rotation: -.08 };
  const waterMaterial = new THREE.MeshPhysicalMaterial({
    color: "#3d94a9",
    roughness: .19,
    metalness: .04,
    transmission: .12,
    transparent: true,
    opacity: .94,
    clearcoat: .55
  });
  lake = new THREE.Mesh(new THREE.CircleGeometry(1, 128), waterMaterial);
  lake.rotation.x = -Math.PI / 2;
  lake.rotation.z = lakeRadius.rotation;
  lake.scale.set(lakeRadius.x, lakeRadius.z, 1);
  lake.position.copy(lakeCenter);
  lake.position.y = .08;
  lake.receiveShadow = true;
  world.add(lake);

  const shore = new THREE.Mesh(
    new THREE.RingGeometry(1, 1.025, 128),
    material("#d3c7a5", .96)
  );
  shore.rotation.x = -Math.PI / 2;
  shore.rotation.z = lakeRadius.rotation;
  shore.scale.set(lakeRadius.x, lakeRadius.z, 1);
  shore.position.copy(lakeCenter);
  shore.position.y = .11;
  world.add(shore);
}

function addSukhnaPromenade() {
  const edgeX = lakeCenter.x - lakeRadius.x - 28;
  const promenade = new THREE.Mesh(
    new THREE.PlaneGeometry(82, 520),
    material("#c7b99e", .94)
  );
  promenade.rotation.x = -Math.PI / 2;
  promenade.position.set(edgeX, .12, lakeCenter.z + 15);
  promenade.receiveShadow = true;
  world.add(promenade);

  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, .7, 520),
    material("#e2d6ba", .9)
  );
  curb.position.set(edgeX + 41, .42, lakeCenter.z + 15);
  curb.castShadow = true;
  curb.receiveShadow = true;
  world.add(curb);

  const railMaterial = material("#d7d2c4", .42, .18);
  const posts = new THREE.InstancedMesh(
    new THREE.BoxGeometry(.22, 1.15, .22),
    railMaterial,
    34
  );
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < 34; i++) {
    matrix.makeTranslation(edgeX + 39.5, .95, lakeCenter.z - 240 + i * 14.5);
    posts.setMatrixAt(i, matrix);
  }
  posts.castShadow = true;
  world.add(posts);

  for (let i = 0; i < 9; i++) {
    const bench = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, .2, .72), material("#704a2f", .9));
    seat.position.y = .78;
    seat.castShadow = true;
    bench.add(seat);
    for (const x of [-1.25, 1.25]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(.16, .72, .16), material("#30363b", .7, .2));
      leg.position.set(x, .39, 0);
      bench.add(leg);
    }
    bench.position.set(edgeX - 24, .12, lakeCenter.z - 210 + i * 52);
    bench.rotation.y = Math.PI / 2;
    world.add(bench);
  }

  const lampPosts = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(.12, .18, 5, 9),
    material("#303943", .54, .3),
    12
  );
  for (let i = 0; i < 12; i++) {
    matrix.makeTranslation(edgeX - 32, 2.62, lakeCenter.z - 235 + i * 43);
    lampPosts.setMatrixAt(i, matrix);
  }
  lampPosts.castShadow = true;
  world.add(lampPosts);

  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(45, 48),
    material("#b9aa8e", .96)
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(edgeX - 25, .13, lakeCenter.z + 15);
  plaza.receiveShadow = true;
  world.add(plaza);
}

function insideLake(position, margin = 0) {
  const dx = position.x - lakeCenter.x;
  const dz = position.z - lakeCenter.z;
  const cos = Math.cos(-lakeRadius.rotation);
  const sin = Math.sin(-lakeRadius.rotation);
  const x = dx * cos - dz * sin;
  const z = dx * sin + dz * cos;
  return (x * x) / ((lakeRadius.x + margin) ** 2) +
    (z * z) / ((lakeRadius.z + margin) ** 2) < 1;
}

function addBuildings() {
  const sourceRoads = mapData.roads.filter(road =>
    ["residential", "tertiary", "secondary"].includes(road.type)
  );
  const transforms = [];
  let counter = 0;
  for (const road of sourceRoads) {
    if (counter >= 620) break;
    if (seeded(road.id) < .48) continue;
    const step = Math.max(2, Math.floor(road.points.length / 4));
    for (let i = 0; i < road.points.length && counter < 620; i += step) {
      const [x, z] = road.points[i];
      const next = road.points[Math.min(road.points.length - 1, i + 1)];
      const dx = next[0] - x;
      const dz = next[1] - z;
      const length = Math.hypot(dx, dz) || 1;
      const side = seeded(road.id + i * 7) > .5 ? 1 : -1;
      const offset = 18 + seeded(road.id + i * 13) * 24;
      const bx = x + (-dz / length) * offset * side;
      const bz = z + (dx / length) * offset * side;
      const test = new THREE.Vector3(bx, 0, bz);
      if (insideLake(test, 25)) continue;
      const width = 11 + seeded(road.id + i * 3) * 22;
      const depth = 10 + seeded(road.id + i * 5) * 25;
      const height = 7 + seeded(road.id + i * 11) * 21;
      transforms.push({
        x: bx, z: bz, width, depth, height,
        rotation: Math.atan2(dx, dz),
        color: new THREE.Color().setHSL(.07 + seeded(road.id + i) * .05, .18, .53 + seeded(i + road.id) * .18)
      });
      counter++;
    }
  }

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const buildings = new THREE.InstancedMesh(
    geometry,
    material("#bca98f", .91),
    transforms.length
  );
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  transforms.forEach((item, index) => {
    quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), item.rotation);
    matrix.compose(
      new THREE.Vector3(item.x, item.height / 2, item.z),
      quaternion,
      new THREE.Vector3(item.width, item.height, item.depth)
    );
    buildings.setMatrixAt(index, matrix);
    buildings.setColorAt(index, item.color);
  });
  buildings.castShadow = true;
  buildings.receiveShadow = true;
  buildings.instanceMatrix.needsUpdate = true;
  world.add(buildings);
}

function addTrees() {
  const placements = [];
  const roads = mapData.roads.filter(road =>
    ["primary", "secondary", "tertiary", "pedestrian", "cycleway"].includes(road.type)
  );
  for (const road of roads) {
    if (placements.length >= 430) break;
    if (seeded(road.id) < .66) continue;
    const point = road.points[Math.floor(seeded(road.id + 9) * road.points.length)];
    const next = road.points[Math.min(road.points.length - 1, 1)];
    const dx = next[0] - road.points[0][0];
    const dz = next[1] - road.points[0][1];
    const length = Math.hypot(dx, dz) || 1;
    const side = seeded(road.id + 2) > .5 ? 1 : -1;
    const x = point[0] + (-dz / length) * (road.width + 6) * side;
    const z = point[1] + (dx / length) * (road.width + 6) * side;
    const test = new THREE.Vector3(x, 0, z);
    if (!insideLake(test, 4)) placements.push({ x, z, scale: .8 + seeded(road.id + 4) * .65 });
  }

  const trunk = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(.28, .42, 4, 7),
    material("#68452d", 1),
    placements.length
  );
  const crown = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(2.4, 1),
    material("#2f7042", .96),
    placements.length
  );
  const matrix = new THREE.Matrix4();
  placements.forEach((item, index) => {
    matrix.compose(
      new THREE.Vector3(item.x, 2 * item.scale, item.z),
      new THREE.Quaternion(),
      new THREE.Vector3(item.scale, item.scale, item.scale)
    );
    trunk.setMatrixAt(index, matrix);
    matrix.compose(
      new THREE.Vector3(item.x, 5.1 * item.scale, item.z),
      new THREE.Quaternion(),
      new THREE.Vector3(item.scale, item.scale, item.scale)
    );
    crown.setMatrixAt(index, matrix);
  });
  trunk.castShadow = true;
  crown.castShadow = true;
  world.add(trunk, crown);
}

function createHumanoid(shirtColor, trousersColor, skinColor = "#b87950") {
  const group = new THREE.Group();
  const skin = material(skinColor, .82);
  const shirt = material(shirtColor, .76);
  const trousers = material(trousersColor, .9);
  const hair = material("#181a20", .95);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.38, .7, 4, 8), shirt);
  torso.position.y = 1.35;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(.3, 16, 12), skin);
  head.position.y = 2.16;
  head.castShadow = true;
  group.add(head);

  const hairMesh = new THREE.Mesh(
    new THREE.SphereGeometry(.31, 16, 8, 0, Math.PI * 2, 0, Math.PI * .48),
    hair
  );
  hairMesh.position.y = 2.23;
  group.add(hairMesh);

  const limbs = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * .5, 1.62, 0);
    const armMesh = new THREE.Mesh(new THREE.CapsuleGeometry(.105, .62, 3, 7), skin);
    armMesh.position.y = -.35;
    armMesh.castShadow = true;
    arm.add(armMesh);
    group.add(arm);

    const leg = new THREE.Group();
    leg.position.set(side * .22, .98, 0);
    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(.13, .7, 3, 7), trousers);
    legMesh.position.y = -.48;
    legMesh.castShadow = true;
    leg.add(legMesh);
    group.add(leg);
    limbs.push({ arm, leg, side });
  }

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(.65, 20),
    new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: .22, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .03;
  group.add(shadow);
  group.userData.limbs = limbs;
  return group;
}

function animateHumanoid(group, phase, amount = 1) {
  for (const limb of group.userData.limbs) {
    const swing = Math.sin(phase) * .72 * amount * limb.side;
    limb.arm.rotation.x = swing;
    limb.leg.rotation.x = -swing;
  }
}

function addPlayer() {
  player = createHumanoid("#d94d37", "#233554", "#c48459");
  const spawn = new THREE.Vector3(
    lakeCenter.x - lakeRadius.x - 28,
    0,
    lakeCenter.z + 145
  );
  player.position.copy(spawn);
  player.rotation.y = playerState.heading;
  player.scale.setScalar(1.08);
  playerState.lastSafe.copy(player.position);
  world.add(player);
  playerParts = player.userData;
}

function nearbyRoadPoints(radius = 1100) {
  const output = [];
  for (const road of mapData.roads) {
    for (let i = 0; i < road.points.length; i += 3) {
      const [x, z] = road.points[i];
      if (Math.hypot(x - player.position.x, z - player.position.z) < radius) {
        output.push({ x, z, id: road.id + i });
      }
    }
  }
  return output;
}

function addNpcs() {
  const points = nearbyRoadPoints();
  const palette = ["#2f7ebd", "#e09a32", "#6c4ca5", "#32946b", "#c54b5c", "#e6c84b"];
  for (let i = 0; i < 24; i++) {
    const point = i < 10 ? {
      x: player.position.x + (i % 2 ? 16 : -17) + (seeded(i) - .5) * 10,
      z: player.position.z - 35 - i * 25
    } : (points[Math.floor(seeded(i + 44) * points.length)] || {
      x: player.position.x + (seeded(i) - .5) * 300,
      z: player.position.z + (seeded(i + 2) - .5) * 300
    });
    const npc = createHumanoid(palette[i % palette.length], i % 2 ? "#30394d" : "#4d4037");
    npc.scale.setScalar(.9 + seeded(i + 6) * .15);
    npc.position.set(point.x, 0, point.z);
    npc.rotation.y = seeded(i + 3) * Math.PI * 2;
    npc.userData.heading = npc.rotation.y;
    npc.userData.speed = .85 + seeded(i + 8) * .85;
    npc.userData.phase = seeded(i + 12) * 10;
    npc.userData.home = npc.position.clone();
    npc.userData.turnTimer = 2 + seeded(i + 16) * 5;
    world.add(npc);
    npcs.push(npc);
  }
}

function addCoins() {
  const points = nearbyRoadPoints(1450).filter((_, index) => index % 3 === 0);
  const geometry = new THREE.TorusGeometry(.42, .13, 10, 22);
  const coinMaterial = new THREE.MeshStandardMaterial({
    color: "#ffca28",
    emissive: "#8a4f00",
    emissiveIntensity: .32,
    roughness: .3,
    metalness: .75
  });
  for (let i = 0; i < 42; i++) {
    const point = i < 12 ? {
      x: player.position.x + (i % 3 - 1) * 7,
      z: player.position.z - 22 - i * 15
    } : points[Math.floor(seeded(i + 101) * points.length)];
    if (!point) continue;
    const coin = new THREE.Mesh(geometry, coinMaterial);
    coin.position.set(point.x, 1.15, point.z);
    coin.castShadow = true;
    coin.userData.phase = seeded(i) * Math.PI * 2;
    world.add(coin);
    coins.push(coin);
  }
}

function addLandmarkLabels() {
  for (const landmark of mapData.landmarks) {
    if (!["sukhna", "sector1", "sector3", "sector4", "sector5", "sector8", "rock", "capitol"].includes(landmark.id)) continue;
    const labelCanvas = document.createElement("canvas");
    labelCanvas.width = 512;
    labelCanvas.height = 112;
    const labelContext = labelCanvas.getContext("2d");
    labelContext.fillStyle = "rgba(13,38,34,.9)";
    labelContext.roundRect(8, 8, 496, 96, 20);
    labelContext.fill();
    labelContext.strokeStyle = "#f2e8cb";
    labelContext.lineWidth = 5;
    labelContext.stroke();
    labelContext.fillStyle = "#ffffff";
    labelContext.font = "900 42px Segoe UI";
    labelContext.textAlign = "center";
    labelContext.fillText(landmark.name, 256, 70);
    const texture = new THREE.CanvasTexture(labelCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false
    }));
    sprite.position.set(landmark.point[0], 22, landmark.point[1]);
    sprite.scale.set(46, 10, 1);
    world.add(sprite);
  }
}

function updatePlayer(dt, elapsed) {
  const turning = Number(keys.left) - Number(keys.right);
  playerState.heading += turning * dt * 1.75;
  const direction = Number(keys.forward) - Number(keys.backward);
  const speed = keys.run ? 9.4 : 5.1;
  playerState.moving = direction !== 0;

  if (direction) {
    playerState.lastSafe.copy(player.position);
    player.position.x += Math.sin(playerState.heading) * speed * direction * dt;
    player.position.z += Math.cos(playerState.heading) * speed * direction * dt;
    if (insideLake(player.position, 2)) player.position.copy(playerState.lastSafe);
  }

  player.rotation.y = playerState.heading;
  animateHumanoid(player, elapsed * (keys.run ? 12 : 8), playerState.moving ? 1 : .08);
}

function updateCamera(dt) {
  const angle = playerState.heading + playerState.cameraYaw;
  const forward = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
  const desired = player.position.clone()
    .addScaledVector(forward, -6.7)
    .add(new THREE.Vector3(0, 3.8 + playerState.cameraPitch * 4.5, 0));
  camera.position.lerp(desired, 1 - Math.exp(-dt * 6.5));
  const target = player.position.clone().add(new THREE.Vector3(0, 1.35, 0));
  camera.lookAt(target);
  sun.position.set(player.position.x - 500, 850, player.position.z + 420);
  sun.target.position.copy(player.position);
}

function updateNpcs(dt, elapsed) {
  for (const npc of npcs) {
    npc.userData.turnTimer -= dt;
    if (npc.userData.turnTimer <= 0) {
      npc.userData.heading += (seeded(elapsed + npc.id) - .5) * 1.7;
      npc.userData.turnTimer = 2.5 + seeded(elapsed * 2 + npc.id) * 5;
    }
    const homeDistance = npc.position.distanceTo(npc.userData.home);
    if (homeDistance > 85) {
      npc.userData.heading = Math.atan2(
        npc.userData.home.x - npc.position.x,
        npc.userData.home.z - npc.position.z
      );
    }
    const old = npc.position.clone();
    npc.position.x += Math.sin(npc.userData.heading) * npc.userData.speed * dt;
    npc.position.z += Math.cos(npc.userData.heading) * npc.userData.speed * dt;
    if (insideLake(npc.position, 1)) {
      npc.position.copy(old);
      npc.userData.heading += Math.PI * .7;
    }
    npc.rotation.y = npc.userData.heading;
    animateHumanoid(npc, elapsed * 6 + npc.userData.phase, .68);
  }
}

function updateCoins(dt, elapsed) {
  for (let i = coins.length - 1; i >= 0; i--) {
    const coin = coins[i];
    coin.rotation.y += dt * 2.8;
    coin.position.y = 1.18 + Math.sin(elapsed * 2.2 + coin.userData.phase) * .16;
    if (coin.position.distanceTo(player.position) < 1.65) {
      world.remove(coin);
      coins.splice(i, 1);
      playerState.coins++;
      coinCount.textContent = playerState.coins;
      showToast("+1 Chandigarh coin");
    }
  }
}

function nearestLocation() {
  let nearest = null;
  let best = Infinity;
  for (const landmark of mapData.landmarks) {
    const distance = Math.hypot(
      landmark.point[0] - player.position.x,
      landmark.point[1] - player.position.z
    );
    if (distance < best) {
      best = distance;
      nearest = landmark;
    }
  }
  locationName.textContent = nearest?.name || "CHANDIGARH";

  let roadName = "Exploring the City Beautiful";
  let roadDistance = Infinity;
  for (const road of namedRoads) {
    for (let i = 0; i < road.points.length; i += 2) {
      const point = road.points[i];
      const distance = Math.hypot(point[0] - player.position.x, point[1] - player.position.z);
      if (distance < roadDistance) {
        roadDistance = distance;
        roadName = road.name;
      }
    }
  }
  streetName.textContent = roadDistance < 70 ? roadName : "Between sectors";
}

function drawMiniMap() {
  const width = miniMap.width;
  const height = miniMap.height;
  const scale = .085;
  mapContext.clearRect(0, 0, width, height);
  mapContext.fillStyle = "#0b1724";
  mapContext.fillRect(0, 0, width, height);

  mapContext.save();
  mapContext.translate(width / 2, height / 2);
  mapContext.strokeStyle = "rgba(201,215,218,.34)";
  mapContext.lineWidth = 1;
  for (let r = 0; r < mapData.roads.length; r += 3) {
    const road = mapData.roads[r];
    if (!road.points.some(point =>
      Math.abs(point[0] - player.position.x) < width / scale &&
      Math.abs(point[1] - player.position.z) < height / scale
    )) continue;
    mapContext.beginPath();
    road.points.forEach((point, index) => {
      const x = (point[0] - player.position.x) * scale;
      const y = (point[1] - player.position.z) * scale;
      if (index) mapContext.lineTo(x, y);
      else mapContext.moveTo(x, y);
    });
    mapContext.stroke();
  }

  const lakeX = (lakeCenter.x - player.position.x) * scale;
  const lakeY = (lakeCenter.z - player.position.z) * scale;
  mapContext.fillStyle = "rgba(74,160,184,.72)";
  mapContext.beginPath();
  mapContext.ellipse(lakeX, lakeY, lakeRadius.x * scale, lakeRadius.z * scale, lakeRadius.rotation, 0, Math.PI * 2);
  mapContext.fill();

  mapContext.rotate(-playerState.heading);
  mapContext.fillStyle = "#ffd34f";
  mapContext.beginPath();
  mapContext.moveTo(0, -9);
  mapContext.lineTo(6, 7);
  mapContext.lineTo(-6, 7);
  mapContext.closePath();
  mapContext.fill();
  mapContext.restore();
}

function showToast(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.remove("hidden");
  toast.style.animation = "none";
  void toast.offsetWidth;
  toast.style.animation = "";
  toastTimer = setTimeout(() => toast.classList.add("hidden"), 900);
}

function animate(timestamp) {
  timer.update(timestamp);
  const dt = Math.min(timer.getDelta(), .035);
  const elapsed = timer.getElapsed();
  if (player && playerState.started) {
    updatePlayer(dt, elapsed);
    updateCamera(dt);
    updateNpcs(dt, elapsed);
    updateCoins(dt, elapsed);
    locationTimer -= dt;
    mapTimer -= dt;
    if (locationTimer <= 0) {
      nearestLocation();
      locationTimer = .65;
    }
    if (mapTimer <= 0) {
      drawMiniMap();
      mapTimer = .16;
    }
  } else if (player) {
    updateCamera(dt);
  }
  if (lake) lake.material.color.offsetHSL(0, 0, Math.sin(elapsed * .45) * .00012);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

async function init() {
  try {
    loadingText.textContent = "Loading real roads around Sukhna Lake...";
    mapData = chandigarhMap;
    loadingText.textContent = "Constructing roads, lake and sector blocks...";
    addGround();
    addLake();
    addSukhnaPromenade();
    addRoads();
    addBuildings();
    addTrees();
    addPlayer();
    addNpcs();
    addCoins();
    addLandmarkLabels();
    camera.position.copy(player.position).add(new THREE.Vector3(-7, 5, -7));
    camera.lookAt(player.position);
    loadingText.textContent = "Sukhna Lake and nearby sectors are ready.";
    startButton.disabled = false;
  } catch (error) {
    console.error(error);
    loadingText.textContent = "The 3D city could not load. Refresh to try again.";
  }
}

startButton.addEventListener("click", () => {
  playerState.started = true;
  loadingScreen.classList.add("hidden");
  hud.classList.remove("hidden");
  mapCard.classList.remove("hidden");
  if (matchMedia("(pointer: coarse)").matches) mobileControls.classList.remove("hidden");
  nearestLocation();
  timer.reset();
});

const keyMap = {
  ArrowUp: "forward", w: "forward", W: "forward",
  ArrowDown: "backward", s: "backward", S: "backward",
  ArrowLeft: "left", a: "left", A: "left",
  ArrowRight: "right", d: "right", D: "right",
  Shift: "run"
};
window.addEventListener("keydown", event => {
  const action = keyMap[event.key];
  if (action) {
    event.preventDefault();
    keys[action] = true;
  }
});
window.addEventListener("keyup", event => {
  const action = keyMap[event.key];
  if (action) {
    event.preventDefault();
    keys[action] = false;
  }
});

mobileControls.querySelectorAll("button").forEach(button => {
  const action = button.dataset.key;
  const on = event => {
    event.preventDefault();
    keys[action] = true;
    button.classList.add("active");
  };
  const off = event => {
    event.preventDefault();
    keys[action] = false;
    button.classList.remove("active");
  };
  button.addEventListener("pointerdown", on);
  button.addEventListener("pointerup", off);
  button.addEventListener("pointercancel", off);
  button.addEventListener("pointerleave", off);
});

canvas.addEventListener("pointerdown", event => {
  dragStart = { x: event.clientX, y: event.clientY };
  canvas.setPointerCapture?.(event.pointerId);
});
canvas.addEventListener("pointermove", event => {
  if (!dragStart) return;
  const dx = event.clientX - dragStart.x;
  const dy = event.clientY - dragStart.y;
  playerState.cameraYaw -= dx * .004;
  playerState.cameraPitch = THREE.MathUtils.clamp(playerState.cameraPitch + dy * .0025, -.08, .68);
  dragStart = { x: event.clientX, y: event.clientY };
});
canvas.addEventListener("pointerup", () => { dragStart = null; });
canvas.addEventListener("pointercancel", () => { dragStart = null; });

window.addEventListener("blur", () => Object.keys(keys).forEach(key => { keys[key] = false; }));
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
});

init();
animate();
