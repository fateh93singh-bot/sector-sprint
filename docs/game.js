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
    sound: document.getElementById("soundButton")
  };

  const W = canvas.width;
  const H = canvas.height;
  const HORIZON = 170;
  const ROAD_BOTTOM = 880;
  const SECTORS = [
    { name: "SECTOR 17", sky: "#63cfe3", ground: "#83b968", accent: "#f39242", landmark: "PLAZA" },
    { name: "SECTOR 22", sky: "#f7b36b", ground: "#8eb25d", accent: "#e45252", landmark: "MARKET" },
    { name: "SECTOR 35", sky: "#8fc8ee", ground: "#65a56e", accent: "#f0c348", landmark: "CAFÉS" },
    { name: "SUKHNA LAKE", sky: "#88b9e9", ground: "#4f9ca2", accent: "#f59c5f", landmark: "LAKE" },
    { name: "CAPITOL", sky: "#b29ce4", ground: "#77a765", accent: "#f37565", landmark: "OPEN HAND" }
  ];

  let state = "menu";
  let lastTime = 0;
  let distance = 0;
  let coinCount = 0;
  let speed = 310;
  let spawnTimer = 0;
  let coinTimer = 0;
  let stripeOffset = 0;
  let sectorIndex = 0;
  let soundOn = true;
  let obstacles = [];
  let coins = [];
  let particles = [];
  let touchStart = null;

  const player = {
    lane: 1,
    x: W / 2,
    targetX: W / 2,
    y: 442,
    jumpY: 0,
    velocityY: 0,
    runPhase: 0
  };

  function laneX(lane, y = H) {
    const t = (y - HORIZON) / (H - HORIZON);
    return W / 2 + (lane - 1) * (64 + 170 * t);
  }

  function resetGame() {
    distance = 0;
    coinCount = 0;
    speed = 310;
    spawnTimer = .65;
    coinTimer = 1.1;
    stripeOffset = 0;
    sectorIndex = 0;
    obstacles = [];
    coins = [];
    particles = [];
    Object.assign(player, {
      lane: 1, x: W / 2, targetX: W / 2,
      y: 442, jumpY: 0, velocityY: 0, runPhase: 0
    });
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
    ui.sector.textContent = SECTORS[sectorIndex].name;
  }

  function move(direction) {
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
      // Audio is optional.
    }
  }

  function spawnObstacle() {
    const openLane = Math.floor(Math.random() * 3);
    const blockedCount = Math.random() < .34 ? 2 : 1;
    const choices = [0, 1, 2].filter(lane => lane !== openLane);
    for (let i = 0; i < blockedCount; i++) {
      const lane = blockedCount === 1 ? Math.floor(Math.random() * 3) : choices[i];
      obstacles.push({
        lane, z: 0, type: Math.random() < .72 ? "naka" : "cone",
        checked: false
      });
    }
  }

  function spawnCoinLine() {
    const lane = Math.floor(Math.random() * 3);
    for (let i = 0; i < 5; i++) {
      coins.push({ lane, z: -i * .12, collected: false });
    }
  }

  function update(dt) {
    if (state !== "playing") return;
    speed = Math.min(650, 310 + distance * .095);
    distance += speed * dt * .055;
    stripeOffset = (stripeOffset + speed * dt) % 110;
    sectorIndex = Math.floor(Math.max(0, distance) / 450) % SECTORS.length;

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
            vy: -Math.random() * 150,
            life: .45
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
  }

  function project(z, lane) {
    const eased = z * z;
    const y = HORIZON + eased * (H - HORIZON + 70);
    const x = laneX(lane, y);
    const scale = .18 + eased * 1.04;
    return { x, y, scale };
  }

  function drawBackground() {
    const theme = SECTORS[sectorIndex];
    const gradient = ctx.createLinearGradient(0, 0, 0, HORIZON + 120);
    gradient.addColorStop(0, theme.sky);
    gradient.addColorStop(1, "#f6d99d");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,238,175,.78)";
    ctx.beginPath();
    ctx.arc(790, 82, 38, 0, Math.PI * 2);
    ctx.fill();

    // Distant Chandigarh-inspired geometry.
    ctx.fillStyle = "#d9bd91";
    for (let i = 0; i < 9; i++) {
      const x = i * 125 - (stripeOffset * .08);
      const height = 34 + (i % 3) * 18;
      ctx.fillRect(x, HORIZON - height, 92, height);
      ctx.fillStyle = theme.accent;
      for (let w = 0; w < 3; w++) ctx.fillRect(x + 12 + w * 25, HORIZON - height + 12, 12, 13);
      ctx.fillStyle = "#d9bd91";
    }

    ctx.fillStyle = theme.ground;
    ctx.fillRect(0, HORIZON, W, H - HORIZON);

    drawTrees();

    // Perspective road.
    ctx.fillStyle = "#404657";
    ctx.beginPath();
    ctx.moveTo(390, HORIZON);
    ctx.lineTo(570, HORIZON);
    ctx.lineTo(ROAD_BOTTOM, H);
    ctx.lineTo(W - ROAD_BOTTOM, H);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#ede3c7";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(390, HORIZON);
    ctx.lineTo(W - ROAD_BOTTOM, H);
    ctx.moveTo(570, HORIZON);
    ctx.lineTo(ROAD_BOTTOM, H);
    ctx.stroke();

    drawLaneMarkers();
    drawSectorSign(theme);
  }

  function drawTrees() {
    for (let side = -1; side <= 1; side += 2) {
      for (let i = 0; i < 6; i++) {
        const y = HORIZON + 32 + i * 62;
        const spread = 105 + i * 43;
        const x = W / 2 + side * spread;
        const size = 18 + i * 4;
        ctx.fillStyle = "#654931";
        ctx.fillRect(x - 4, y - size / 3, 8, size);
        ctx.fillStyle = i % 2 ? "#276f4e" : "#348159";
        ctx.beginPath();
        ctx.arc(x, y - size / 2, size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawLaneMarkers() {
    ctx.strokeStyle = "rgba(255,255,255,.62)";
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

  function drawSectorSign(theme) {
    ctx.save();
    ctx.translate(78, 160);
    ctx.fillStyle = "#226348";
    roundRect(-55, -34, 138, 55, 8);
    ctx.fill();
    ctx.strokeStyle = "#f4f0d9";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "900 15px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText(theme.name, 14, -11);
    ctx.font = "700 11px Segoe UI";
    ctx.fillText(theme.landmark + " →", 14, 7);
    ctx.fillStyle = "#69615a";
    ctx.fillRect(7, 21, 8, 42);
    ctx.restore();
  }

  function drawPolice() {
    const chase = Math.sin(player.runPhase * .7) * 3;
    ctx.save();
    ctx.translate(W / 2 - 104, 463 + chase);
    ctx.fillStyle = "#173c78";
    ctx.fillRect(-18, -64, 36, 50);
    ctx.fillStyle = "#dca77d";
    ctx.beginPath();
    ctx.arc(0, -73, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#183866";
    ctx.fillRect(-17, -88, 34, 9);
    ctx.fillStyle = "#101b34";
    ctx.fillRect(-18, -14, 13, 34 + chase);
    ctx.fillRect(5, -14, 13, 34 - chase);
    ctx.fillStyle = "#fff";
    ctx.font = "800 9px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText("POLICE", 0, -37);
    ctx.restore();
  }

  function drawPlayer() {
    const bob = Math.sin(player.runPhase) * 4;
    const y = player.y + player.jumpY + bob;
    const leg = Math.sin(player.runPhase) * 13;
    ctx.save();
    ctx.translate(player.x, y);
    ctx.rotate((player.targetX - player.x) * -.0018);

    ctx.strokeStyle = "#17213b";
    ctx.lineWidth = 12;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-7, -22);
    ctx.lineTo(-12 - leg, 18);
    ctx.moveTo(7, -22);
    ctx.lineTo(12 + leg, 18);
    ctx.stroke();

    ctx.strokeStyle = "#efb04e";
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(-18, -56);
    ctx.lineTo(-29 + leg * .4, -26);
    ctx.moveTo(18, -56);
    ctx.lineTo(29 - leg * .4, -26);
    ctx.stroke();

    ctx.fillStyle = "#f15c4a";
    roundRect(-24, -82, 48, 65, 15);
    ctx.fill();
    ctx.fillStyle = "#f7c398";
    ctx.beginPath();
    ctx.arc(0, -96, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1d2947";
    ctx.beginPath();
    ctx.arc(0, -102, 20, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#f7df55";
    ctx.fillRect(-18, -68, 36, 10);
    ctx.restore();
  }

  function drawObstacle(item) {
    const p = project(item.z, item.lane);
    if (p.y < HORIZON) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.scale, p.scale);
    if (item.type === "naka") {
      ctx.fillStyle = "#e8e4d8";
      roundRect(-58, -53, 116, 39, 6);
      ctx.fill();
      ctx.fillStyle = "#e04c3e";
      for (let x = -52; x < 52; x += 34) {
        ctx.save();
        ctx.translate(x, -34);
        ctx.rotate(-.55);
        ctx.fillRect(-7, -22, 14, 44);
        ctx.restore();
      }
      ctx.fillStyle = "#3b4252";
      ctx.fillRect(-50, -14, 9, 26);
      ctx.fillRect(41, -14, 9, 26);
      ctx.fillStyle = "#f6c945";
      ctx.beginPath();
      ctx.arc(-48, -58, 7, 0, Math.PI * 2);
      ctx.arc(48, -58, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#f07c35";
      ctx.beginPath();
      ctx.moveTo(0, -58);
      ctx.lineTo(31, 5);
      ctx.lineTo(-31, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#f7e8c8";
      ctx.fillRect(-17, -24, 34, 10);
      ctx.fillStyle = "#454a58";
      ctx.fillRect(-40, 5, 80, 10);
    }
    ctx.restore();
  }

  function drawCoin(coin) {
    const p = project(coin.z, coin.lane);
    ctx.save();
    ctx.translate(p.x, p.y - 46 * p.scale);
    ctx.scale(p.scale, p.scale);
    ctx.fillStyle = "#ffd847";
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 19, Math.sin(distance * .07) * .4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d98918";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#b96f14";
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
  ui.sound.addEventListener("click", () => {
    soundOn = !soundOn;
    ui.sound.textContent = soundOn ? "🔊" : "🔇";
    ui.sound.setAttribute("aria-label", soundOn ? "Mute sound" : "Enable sound");
  });

  window.addEventListener("keydown", event => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", " ", "a", "d", "w"].includes(event.key)) event.preventDefault();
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

  draw();
  requestAnimationFrame(loop);
})();
