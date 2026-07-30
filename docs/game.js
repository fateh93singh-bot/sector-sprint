(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const ui = {
    start: document.getElementById("startScreen"),
    over: document.getElementById("gameOverScreen"),
    hud: document.getElementById("hud"),
    distance: document.getElementById("distance"),
    sector: document.getElementById("sector"),
    coins: document.getElementById("coins"),
    finalDistance: document.getElementById("finalDistance"),
    finalCoins: document.getElementById("finalCoins"),
    bestDistance: document.getElementById("bestDistance"),
    overTitle: document.getElementById("gameOverTitle"),
    sound: document.getElementById("soundButton"),
    route: document.getElementById("routeScreen"),
    junction: document.getElementById("junctionName"),
    routeLeft: document.getElementById("routeLeft"),
    routeRight: document.getElementById("routeRight"),
    routeLeftName: document.getElementById("routeLeftName"),
    routeRightName: document.getElementById("routeRightName"),
    routeLeftRoad: document.getElementById("routeLeftRoad"),
    routeRightRoad: document.getElementById("routeRightRoad")
  };

  const W = canvas.width;
  const H = canvas.height;
  const HORIZON = 170;
  const ROAD_BOTTOM = 880;
  const LOCATIONS = {
    sukhna: {
      name: "SUKHNA LAKE", landmark: "LAKE PROMENADE", tint: "#f0b96c",
      junction: "OLD BARRICADE CHOWK",
      choices: [
        { id: "rock", name: "ROCK GARDEN", road: "via Uttar Marg" },
        { id: "sector8", name: "SECTOR 8", road: "via Sarovar Path" }
      ]
    },
    rock: {
      name: "ROCK GARDEN", landmark: "NEK CHAND'S GARDEN", tint: "#d98961",
      junction: "UTTAR MARG ROTARY",
      choices: [
        { id: "capitol", name: "CAPITOL COMPLEX", road: "toward Sector 1" },
        { id: "sector17", name: "SECTOR 17", road: "toward Jan Marg" }
      ]
    },
    sector8: {
      name: "SECTOR 8", landmark: "MADHYA MARG", tint: "#80bd8b",
      junction: "HIRA SINGH CHOWK",
      choices: [
        { id: "sector17", name: "SECTOR 17", road: "toward city centre" },
        { id: "itpark", name: "IT PARK", road: "toward Kishangarh" }
      ]
    },
    capitol: {
      name: "CAPITOL COMPLEX", landmark: "OPEN HAND", tint: "#bca3dc",
      junction: "JAN MARG ROUNDABOUT",
      choices: [
        { id: "rock", name: "ROCK GARDEN", road: "back via Uttar Marg" },
        { id: "sector17", name: "SECTOR 17", road: "south on Jan Marg" }
      ]
    },
    sector17: {
      name: "SECTOR 17", landmark: "PLAZA", tint: "#ed9a55",
      junction: "MATTKA CHOWK",
      choices: [
        { id: "rose", name: "ROSE GARDEN", road: "toward Sector 16" },
        { id: "sector22", name: "SECTOR 22", road: "toward Himalaya Marg" }
      ]
    },
    itpark: {
      name: "IT PARK", landmark: "RAJIV GANDHI PARK", tint: "#69a7d5",
      junction: "KISHANGARH CHOWK",
      choices: [
        { id: "sukhna", name: "SUKHNA LAKE", road: "return to the lake" },
        { id: "sector8", name: "SECTOR 8", road: "via Madhya Marg" }
      ]
    },
    rose: {
      name: "ROSE GARDEN", landmark: "LEISURE VALLEY", tint: "#dd8ea0",
      junction: "SECTOR 16 ROUNDABOUT",
      choices: [
        { id: "sector17", name: "SECTOR 17", road: "toward the plaza" },
        { id: "sector22", name: "SECTOR 22", road: "toward Aroma" }
      ]
    },
    sector22: {
      name: "SECTOR 22", landmark: "MARKET", tint: "#e4a45e",
      junction: "AROMA LIGHT POINT",
      choices: [
        { id: "sector17", name: "SECTOR 17", road: "north to the plaza" },
        { id: "sukhna", name: "SUKHNA LAKE", road: "return via Madhya Marg" }
      ]
    }
  };

  const backdrop = new Image();
  backdrop.src = "assets/sukhna-lake-runner.png";

  let state = "menu";
  let lastTime = 0;
  let distance = 0;
  let coinCount = 0;
  let speed = 310;
  let spawnTimer = 0;
  let coinTimer = 0;
  let stripeOffset = 0;
  let locationId = "sukhna";
  let soundOn = true;
  let obstacles = [];
  let coins = [];
  let particles = [];
  let touchStart = null;
  let obstacleGroupId = 0;
  let clearedGroups = 0;
  let nextJunctionAt = 5;
  let passedGroups = new Set();

  const player = {
    lane: 1, x: W / 2, targetX: W / 2, y: 442,
    jumpY: 0, velocityY: 0, runPhase: 0
  };

  function laneX(lane, y = H) {
    const t = (y - HORIZON) / (H - HORIZON);
    return W / 2 + (lane - 1) * (64 + 170 * t);
  }

  function resetGame() {
    distance = 0;
    coinCount = 0;
    speed = 310;
    spawnTimer = .7;
    coinTimer = 1.1;
    stripeOffset = 0;
    locationId = "sukhna";
    obstacles = [];
    coins = [];
    particles = [];
    obstacleGroupId = 0;
    clearedGroups = 0;
    nextJunctionAt = 5;
    passedGroups = new Set();
    Object.assign(player, {
      lane: 1, x: W / 2, targetX: W / 2,
      y: 442, jumpY: 0, velocityY: 0, runPhase: 0
    });
    ui.route.classList.add("hidden");
    updateHud();
  }

  function startGame() {
    resetGame();
    state = "playing";
    ui.start.classList.add("hidden");
    ui.over.classList.add("hidden");
    ui.hud.classList.remove("hidden");
    lastTime = performance.now();
    beep(310, .06, "square");
  }

  function endGame(title = "Naka encountered!") {
    if (state !== "playing") return;
    state = "over";
    ui.hud.classList.add("hidden");
    ui.over.classList.remove("hidden");
    const meters = Math.floor(distance);
    const best = Math.max(meters, Number(localStorage.getItem("sectorSprintBest") || 0));
    localStorage.setItem("sectorSprintBest", best);
    ui.overTitle.textContent = title;
    ui.finalDistance.textContent = `${meters} m`;
    ui.finalCoins.textContent = coinCount;
    ui.bestDistance.textContent = `${best} m`;
    beep(120, .22, "sawtooth");
  }

  function updateHud() {
    ui.distance.textContent = `${Math.floor(distance)} m`;
    ui.coins.textContent = coinCount;
    ui.sector.textContent = LOCATIONS[locationId].name;
  }

  function move(direction) {
    if (state === "route") {
      chooseRoute(direction < 0 ? 0 : 1);
      return;
    }
    if (state !== "playing") return;
    player.lane = Math.max(0, Math.min(2, player.lane + direction));
    player.targetX = laneX(player.lane);
    beep(210 + player.lane * 45, .035, "sine", .025);
  }

  function jump() {
    if (state !== "playing" || player.jumpY < -2) return;
    player.velocityY = -720;
    beep(430, .07, "square", .035);
  }

  function beep(frequency, duration, type = "sine", volume = .04) {
    if (!soundOn) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      beep.context ||= new AudioContext();
      const oscillator = beep.context.createOscillator();
      const gain = beep.context.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(volume, beep.context.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, beep.context.currentTime + duration);
      oscillator.connect(gain).connect(beep.context.destination);
      oscillator.start();
      oscillator.stop(beep.context.currentTime + duration);
    } catch (_) {
      // Sound is optional.
    }
  }

  function spawnObstacle() {
    obstacleGroupId++;
    const openLane = Math.floor(Math.random() * 3);
    const blockedCount = Math.random() < .34 ? 2 : 1;
    const choices = [0, 1, 2].filter(lane => lane !== openLane);
    for (let i = 0; i < blockedCount; i++) {
      const lane = blockedCount === 1 ? Math.floor(Math.random() * 3) : choices[i];
      obstacles.push({
        lane, z: 0, groupId: obstacleGroupId,
        type: Math.random() < .72 ? "naka" : "cone", checked: false
      });
    }
  }

  function spawnCoinLine() {
    const lane = Math.floor(Math.random() * 3);
    for (let i = 0; i < 5; i++) coins.push({ lane, z: -i * .12, collected: false });
  }

  function showRouteChoice() {
    if (state !== "playing") return;
    state = "route";
    obstacles = [];
    coins = [];
    const location = LOCATIONS[locationId];
    const [left, right] = location.choices;
    ui.junction.textContent = location.junction;
    ui.routeLeftName.textContent = left.name;
    ui.routeLeftRoad.textContent = left.road;
    ui.routeRightName.textContent = right.name;
    ui.routeRightRoad.textContent = right.road;
    ui.route.classList.remove("hidden");
    beep(520, .1, "sine", .045);
    setTimeout(() => beep(680, .12, "sine", .04), 110);
  }

  function chooseRoute(index) {
    if (state !== "route") return;
    const choice = LOCATIONS[locationId].choices[index];
    locationId = choice.id;
    nextJunctionAt = clearedGroups + 5;
    spawnTimer = .75;
    coinTimer = .9;
    state = "playing";
    ui.route.classList.add("hidden");
    updateHud();
    beep(index === 0 ? 420 : 560, .12, "triangle", .05);
  }

  function update(dt) {
    if (state !== "playing") return;
    speed = Math.min(650, 310 + distance * .095);
    distance += speed * dt * .055;
    stripeOffset = (stripeOffset + speed * dt) % 110;

    player.x += (player.targetX - player.x) * Math.min(1, dt * 14);
    player.velocityY += 1900 * dt;
    player.jumpY += player.velocityY * dt;
    if (player.jumpY > 0) {
      player.jumpY = 0;
      player.velocityY = 0;
    }
    player.runPhase += dt * (8 + speed / 80);

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnObstacle();
      spawnTimer = Math.max(.62, 1.18 - speed / 1000) + Math.random() * .38;
    }
    coinTimer -= dt;
    if (coinTimer <= 0) {
      spawnCoinLine();
      coinTimer = 1.45 + Math.random() * 1.2;
    }

    const travel = dt * speed / 370;
    obstacles.forEach(item => {
      item.z += travel;
      if (!item.checked && item.z > .86) {
        item.checked = true;
        if (item.lane === player.lane && player.jumpY > -55) endGame();
      }
      if (item.z > 1.1 && !passedGroups.has(item.groupId)) {
        passedGroups.add(item.groupId);
        clearedGroups++;
      }
    });

    coins.forEach(coin => {
      coin.z += travel;
      if (!coin.collected && coin.z > .83 && coin.z < 1.08 && coin.lane === player.lane) {
        coin.collected = true;
        coinCount++;
        for (let i = 0; i < 7; i++) {
          particles.push({
            x: player.x, y: player.y + player.jumpY - 70,
            vx: (Math.random() - .5) * 170,
            vy: -Math.random() * 150, life: .45
          });
        }
        beep(720 + coinCount % 4 * 80, .06, "sine", .045);
      }
    });

    obstacles = obstacles.filter(item => item.z < 1.2);
    coins = coins.filter(coin => coin.z < 1.2 && !coin.collected);
    particles.forEach(p => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
      p.life -= dt;
    });
    particles = particles.filter(p => p.life > 0);
    updateHud();
    if (state === "playing" && clearedGroups >= nextJunctionAt) showRouteChoice();
  }

  function project(z, lane) {
    const eased = z * z;
    const y = HORIZON + eased * (H - HORIZON + 70);
    return { x: laneX(lane, y), y, scale: .18 + eased * 1.04 };
  }

  function drawBackground() {
    const location = LOCATIONS[locationId];
    if (backdrop.complete && backdrop.naturalWidth) {
      const drift = Math.sin(distance * .006) * 8;
      ctx.drawImage(backdrop, drift - 8, 0, W + 16, H);
      ctx.fillStyle = `${location.tint}20`;
      ctx.fillRect(0, 0, W, H);
    } else {
      const gradient = ctx.createLinearGradient(0, 0, 0, H);
      gradient.addColorStop(0, "#79b9e6");
      gradient.addColorStop(1, "#e8bd75");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.fillStyle = "rgba(20,28,38,.12)";
    ctx.beginPath();
    ctx.moveTo(390, HORIZON);
    ctx.lineTo(570, HORIZON);
    ctx.lineTo(ROAD_BOTTOM, H);
    ctx.lineTo(W - ROAD_BOTTOM, H);
    ctx.closePath();
    ctx.fill();
    drawLaneMarkers();
    drawLocationSign(location);
  }

  function drawLaneMarkers() {
    ctx.strokeStyle = "rgba(255,255,255,.74)";
    ctx.lineWidth = 5;
    ctx.setLineDash([36, 38]);
    ctx.lineDashOffset = stripeOffset;
    for (const lane of [.5, 1.5]) {
      ctx.beginPath();
      ctx.moveTo(laneX(lane, HORIZON), HORIZON);
      ctx.lineTo(laneX(lane, H + 80), H + 80);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  function drawLocationSign(location) {
    ctx.save();
    ctx.translate(91, 151);
    ctx.shadowColor = "rgba(0,0,0,.35)";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "rgba(22,87,66,.94)";
    roundRect(-69, -34, 166, 58, 9);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#f4f0d9";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "900 15px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText(location.name, 14, -10);
    ctx.font = "700 10px Segoe UI";
    ctx.fillText(location.landmark, 14, 8);
    ctx.fillStyle = "#5d554c";
    ctx.fillRect(10, 24, 8, 44);
    ctx.restore();
  }

  function drawRoundabout() {
    if (state !== "route") return;
    const circleY = 150;
    ctx.save();
    ctx.fillStyle = "rgba(26,30,37,.78)";
    ctx.beginPath();
    ctx.ellipse(W / 2, circleY, 165, 67, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f1ead3";
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.fillStyle = "#487d48";
    ctx.beginPath();
    ctx.ellipse(W / 2, circleY, 82, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ded5b8";
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = "#2e663d";
    ctx.beginPath();
    ctx.arc(W / 2, circleY - 20, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "900 45px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("↙", 350, circleY + 8);
    ctx.fillText("↘", 610, circleY + 8);
    ctx.restore();
  }

  function drawShadow(x, y, width, alpha = .28) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "#05080d";
    ctx.beginPath();
    ctx.ellipse(x, y, width, width * .23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPolice() {
    const chase = Math.sin(player.runPhase * .7) * 3;
    const px = W / 2 - 104;
    drawShadow(px, 483, 28);
    ctx.save();
    ctx.translate(px, 463 + chase);
    ctx.lineCap = "round";
    ctx.strokeStyle = "#151b29";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(-8, -18);
    ctx.lineTo(-13 - chase, 22);
    ctx.moveTo(8, -18);
    ctx.lineTo(13 + chase, 22);
    ctx.stroke();
    const shirt = ctx.createLinearGradient(-20, -70, 20, -20);
    shirt.addColorStop(0, "#255fa4");
    shirt.addColorStop(1, "#112e5d");
    ctx.fillStyle = shirt;
    roundRect(-21, -72, 42, 56, 9);
    ctx.fill();
    ctx.fillStyle = "#e0a777";
    ctx.beginPath();
    ctx.arc(0, -83, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#17345d";
    ctx.beginPath();
    ctx.arc(0, -88, 18, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-19, -91, 38, 7);
    ctx.fillStyle = "#f2f6ff";
    ctx.font = "800 8px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("POLICE", 0, -42);
    ctx.restore();
  }

  function drawPlayer() {
    const bob = Math.sin(player.runPhase) * 4;
    const y = player.y + player.jumpY + bob;
    const leg = Math.sin(player.runPhase) * 13;
    drawShadow(player.x, player.y + 23, Math.max(20, 42 + player.jumpY * .1), .3);
    ctx.save();
    ctx.translate(player.x, y);
    ctx.rotate((player.targetX - player.x) * -.0018);
    ctx.lineCap = "round";

    ctx.strokeStyle = "#17213b";
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(-8, -22);
    ctx.lineTo(-13 - leg, 19);
    ctx.moveTo(8, -22);
    ctx.lineTo(13 + leg, 19);
    ctx.stroke();

    ctx.strokeStyle = "#ce8b43";
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(-19, -58);
    ctx.lineTo(-29 + leg * .4, -27);
    ctx.moveTo(19, -58);
    ctx.lineTo(29 - leg * .4, -27);
    ctx.stroke();

    const jersey = ctx.createLinearGradient(-25, -84, 25, -18);
    jersey.addColorStop(0, "#ff7654");
    jersey.addColorStop(1, "#b72f36");
    ctx.fillStyle = jersey;
    roundRect(-25, -84, 50, 67, 15);
    ctx.fill();
    ctx.fillStyle = "#f4c08f";
    ctx.beginPath();
    ctx.arc(0, -99, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#17223d";
    ctx.beginPath();
    ctx.arc(0, -105, 21, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#f4cc49";
    roundRect(-18, -70, 36, 11, 3);
    ctx.fill();
    ctx.fillStyle = "#a52b33";
    roundRect(-15, -53, 30, 30, 7);
    ctx.fill();
    ctx.strokeStyle = "#ffd85b";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  function drawObstacle(item) {
    const p = project(item.z, item.lane);
    if (p.y < HORIZON) return;
    drawShadow(p.x, p.y + 7 * p.scale, 54 * p.scale, .2);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.scale, p.scale);
    ctx.shadowColor = "rgba(0,0,0,.3)";
    ctx.shadowBlur = 9;
    if (item.type === "naka") {
      const barrier = ctx.createLinearGradient(0, -55, 0, 0);
      barrier.addColorStop(0, "#fffdf4");
      barrier.addColorStop(1, "#c9c5b9");
      ctx.fillStyle = barrier;
      roundRect(-58, -53, 116, 39, 6);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#d9483c";
      for (let x = -52; x < 52; x += 34) {
        ctx.save();
        ctx.translate(x, -34);
        ctx.rotate(-.55);
        ctx.fillRect(-7, -22, 14, 44);
        ctx.restore();
      }
      ctx.fillStyle = "#343b49";
      ctx.fillRect(-50, -14, 9, 26);
      ctx.fillRect(41, -14, 9, 26);
      ctx.fillStyle = "#ffc935";
      ctx.beginPath();
      ctx.arc(-48, -58, 7, 0, Math.PI * 2);
      ctx.arc(48, -58, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#ef742e";
      ctx.beginPath();
      ctx.moveTo(0, -58);
      ctx.lineTo(31, 5);
      ctx.lineTo(-31, 5);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#fff2d6";
      ctx.fillRect(-17, -24, 34, 10);
      ctx.fillStyle = "#343943";
      ctx.fillRect(-40, 5, 80, 10);
    }
    ctx.restore();
  }

  function drawCoin(coin) {
    const p = project(coin.z, coin.lane);
    ctx.save();
    ctx.translate(p.x, p.y - 46 * p.scale);
    ctx.scale(p.scale, p.scale);
    ctx.shadowColor = "#ffdc4e";
    ctx.shadowBlur = 13;
    ctx.fillStyle = "#ffd847";
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 19, Math.sin(distance * .07) * .4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#d98918";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#a86312";
    ctx.font = "900 16px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("₹", 0, 6);
    ctx.restore();
  }

  function drawParticles() {
    particles.forEach(p => {
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = "#ffd847";
      ctx.fillRect(p.x, p.y, 6, 6);
    });
    ctx.globalAlpha = 1;
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function draw() {
    drawBackground();
    drawRoundabout();
    const objects = [
      ...obstacles.map(item => ({ z: item.z, draw: () => drawObstacle(item) })),
      ...coins.map(item => ({ z: item.z, draw: () => drawCoin(item) }))
    ].sort((a, b) => a.z - b.z);
    objects.forEach(item => item.draw());
    drawPolice();
    drawPlayer();
    drawParticles();
  }

  function loop(now) {
    const elapsed = (now - lastTime) / 1000;
    const dt = Math.max(0, Math.min(.034, Number.isFinite(elapsed) ? elapsed : 0));
    lastTime = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  document.getElementById("startButton").addEventListener("click", startGame);
  document.getElementById("restartButton").addEventListener("click", startGame);
  document.getElementById("leftButton").addEventListener("pointerdown", () => move(-1));
  document.getElementById("rightButton").addEventListener("pointerdown", () => move(1));
  document.getElementById("jumpButton").addEventListener("pointerdown", jump);
  ui.routeLeft.addEventListener("click", () => chooseRoute(0));
  ui.routeRight.addEventListener("click", () => chooseRoute(1));
  ui.sound.addEventListener("click", () => {
    soundOn = !soundOn;
    ui.sound.textContent = soundOn ? "🔊" : "🔇";
    ui.sound.setAttribute("aria-label", soundOn ? "Mute sound" : "Enable sound");
  });

  window.addEventListener("keydown", event => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", " ", "a", "d", "w"].includes(event.key)) {
      event.preventDefault();
    }
    if ((state === "menu" || state === "over") && (event.key === "Enter" || event.key === " ")) {
      startGame();
    } else if (event.key === "ArrowLeft" || event.key === "a") {
      move(-1);
    } else if (event.key === "ArrowRight" || event.key === "d") {
      move(1);
    } else if (event.key === "ArrowUp" || event.key === "w" || event.key === " ") {
      jump();
    }
  });

  canvas.addEventListener("pointerdown", event => {
    touchStart = { x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener("pointerup", event => {
    if (!touchStart) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 26) move(dx > 0 ? 1 : -1);
    else if (dy < -22 || Math.abs(dx) < 15) jump();
    touchStart = null;
  });

  backdrop.addEventListener("load", draw, { once: true });
  draw();
  requestAnimationFrame(loop);
})();
