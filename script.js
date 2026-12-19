"use strict";

// ===== 基本設定 =====
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const speedEl = document.getElementById("speed");
const bestEl = document.getElementById("best");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");

const W = canvas.width;
const H = canvas.height;
const ROAD_X = 55;
const ROAD_W = W - ROAD_X * 2;
const LANE_W = ROAD_W / 3;

const player = {
  x: W / 2 - 26,
  y: H - 118,
  w: 52,
  h: 88,
  speedX: 0,
};

let state = "ready"; // ready | playing | paused | gameover
let enemies = [];
let keys = new Set();
let roadOffset = 0;
let speed = 0; // 每幀移動的像素
let score = 0;
let spawnTimer = 0;
let lastTime = 0;
let best = Number(localStorage.getItem("turbo-lane-best") || 0);
bestEl.textContent = best;

const enemyColors = ["#38bdf8", "#a78bfa", "#34d399", "#fb7185", "#f97316", "#e2e8f0"];

// ===== 遊戲流程 =====
function resetGame() {
  enemies = [];
  score = 0;
  speed = 5;
  spawnTimer = 0;
  player.x = W / 2 - player.w / 2;
  player.speedX = 0;
  updateHud();
}

function startGame() {
  resetGame();
  state = "playing";
  overlay.classList.add("hidden");
  pauseBtn.textContent = "暫停";
}

function togglePause() {
  if (state === "playing") {
    state = "paused";
    pauseBtn.textContent = "繼續";
    showOverlay("暫停中", "休息一下，準備好再繼續衝！", "繼續遊戲");
  } else if (state === "paused") {
    state = "playing";
    pauseBtn.textContent = "暫停";
    overlay.classList.add("hidden");
  }
}

function gameOver() {
  state = "gameover";
  if (score > best) {
    best = score;
    localStorage.setItem("turbo-lane-best", String(best));
    bestEl.textContent = best;
  }
  showOverlay("撞車了！", `這一局你得到 ${score} 分。最高分是 ${best} 分，再挑戰一次吧！`, "再玩一次");
}

function showOverlay(title, text, buttonText) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  startBtn.textContent = buttonText;
  overlay.classList.remove("hidden");
}

function updateHud() {
  scoreEl.textContent = score;
  speedEl.textContent = `${Math.round(speed * 18)} km/h`;
}

// ===== 產生敵車 =====
function spawnEnemy() {
  const lane = Math.floor(Math.random() * 3);
  const w = 52;
  const h = 88;
  const x = ROAD_X + lane * LANE_W + (LANE_W - w) / 2;

  // 避免新車和剛產生的車重疊
  if (enemies.some((car) => Math.abs(car.x - x) < 10 && car.y < 40)) return;

  enemies.push({
    x,
    y: -h - 10,
    w,
    h,
    color: enemyColors[Math.floor(Math.random() * enemyColors.length)],
    passed: false,
  });
}

// ===== 更新遊戲狀態 =====
function update(delta) {
  if (state !== "playing") return;

  // 速度會慢慢增加，玩家也可以用上下鍵微調
  speed = Math.min(13, speed + 0.0018 * delta);
  if (keys.has("ArrowUp")) speed = Math.min(14, speed + 0.08);
  if (keys.has("ArrowDown")) speed = Math.max(3.5, speed - 0.1);

  // 玩家左右移動
  const steer = 0.55 * delta;
  if (keys.has("ArrowLeft") || keys.has("a")) player.speedX -= steer;
  if (keys.has("ArrowRight") || keys.has("d")) player.speedX += steer;
  player.speedX *= 0.82; // 摩擦力，讓轉向比較平順
  player.x += player.speedX;
  player.x = Math.max(ROAD_X + 6, Math.min(ROAD_X + ROAD_W - player.w - 6, player.x));

  roadOffset = (roadOffset + speed * delta) % 72;

  spawnTimer -= delta;
  if (spawnTimer <= 0) {
    spawnEnemy();
    // 速度越快，出車間隔越短
    spawnTimer = Math.max(34, 78 - speed * 3.4) + Math.random() * 24;
  }

  for (const car of enemies) {
    car.y += (speed - 1.6) * delta;

    // 成功超車就加分
    if (!car.passed && car.y > player.y + player.h) {
      car.passed = true;
      score += 10;
    }

    // 碰撞判斷：把判定框稍微縮小，玩起來比較公平
    const hit =
      player.x + 7 < car.x + car.w - 7 &&
      player.x + player.w - 7 > car.x + 7 &&
      player.y + 8 < car.y + car.h - 8 &&
      player.y + player.h - 8 > car.y + 8;

    if (hit) {
      updateHud();
      gameOver();
      return;
    }
  }

  enemies = enemies.filter((car) => car.y < H + 110);
  score += delta > 0 ? 0 : 0; // 分數主要來自超車，避免只靠拖時間刷分
  updateHud();
}

// ===== 繪圖 =====
function drawRoad() {
  // 草地
  ctx.fillStyle = "#166534";
  ctx.fillRect(0, 0, W, H);

  // 路面
  ctx.fillStyle = "#334155";
  ctx.fillRect(ROAD_X, 0, ROAD_W, H);

  // 紅白路緣
  for (let y = -48 + (roadOffset % 48); y < H; y += 48) {
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(ROAD_X - 12, y, 12, 24);
    ctx.fillRect(ROAD_X + ROAD_W, y, 12, 24);
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(ROAD_X - 12, y + 24, 12, 24);
    ctx.fillRect(ROAD_X + ROAD_W, y + 24, 12, 24);
  }

  // 車道虛線
  ctx.fillStyle = "#f8fafc";
  for (let lane = 1; lane < 3; lane++) {
    const x = ROAD_X + lane * LANE_W - 4;
    for (let y = -72 + roadOffset; y < H; y += 72) {
      ctx.fillRect(x, y, 8, 38);
    }
  }
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCar(car, color, isPlayer = false) {
  const { x, y, w, h } = car;

  // 輪胎
  ctx.fillStyle = "#111827";
  for (const [tx, ty] of [[x - 5, y + 12], [x + w - 7, y + 12], [x - 5, y + h - 28], [x + w - 7, y + h - 28]]) {
    roundRect(tx, ty, 12, 22, 4);
    ctx.fill();
  }

  // 車身
  ctx.fillStyle = color;
  roundRect(x, y, w, h, 14);
  ctx.fill();

  // 車頂與擋風玻璃
  ctx.fillStyle = "rgb(15 23 42 / 82%)";
  roundRect(x + 8, y + 22, w - 16, 34, 10);
  ctx.fill();
  ctx.fillStyle = "rgb(186 230 253 / 90%)";
  roundRect(x + 11, y + 25, w - 22, 12, 6);
  ctx.fill();

  // 車燈：玩家車朝上，敵車也朝上行駛（被玩家追上）
  ctx.fillStyle = isPlayer ? "#fef08a" : "#fecaca";
  ctx.beginPath();
  ctx.arc(x + 12, y + 8, 5, 0, Math.PI * 2);
  ctx.arc(x + w - 12, y + 8, 5, 0, Math.PI * 2);
  ctx.fill();

  if (isPlayer) {
    // 尾翼，讓玩家車更好辨認
    ctx.fillStyle = "#111827";
    roundRect(x + 4, y + h - 14, w - 8, 8, 4);
    ctx.fill();
  }
}

function draw() {
  drawRoad();
  for (const car of enemies) drawCar(car, car.color);
  drawCar(player, "#ef4444", true);
}

function loop(timestamp) {
  const delta = Math.min(2.2, (timestamp - lastTime) / 16.67 || 1);
  lastTime = timestamp;
  update(delta);
  draw();
  requestAnimationFrame(loop);
}

// ===== 操作 =====
window.addEventListener("keydown", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(event.key)) {
    event.preventDefault();
  }
  if (event.key === " ") {
    if (state === "ready" || state === "gameover") startGame();
    else togglePause();
    return;
  }
  keys.add(key);
});

window.addEventListener("keyup", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  keys.delete(key);
});

function bindHoldButton(id, key) {
  const button = document.getElementById(id);
  const on = (event) => { event.preventDefault(); keys.add(key); };
  const off = () => keys.delete(key);
  button.addEventListener("pointerdown", on);
  button.addEventListener("pointerup", off);
  button.addEventListener("pointerleave", off);
  button.addEventListener("pointercancel", off);
}

bindHoldButton("leftBtn", "ArrowLeft");
bindHoldButton("rightBtn", "ArrowRight");

// 在畫布上拖曳也可以移動車子
let dragging = false;
canvas.addEventListener("pointerdown", (event) => { dragging = true; movePlayerTo(event); });
canvas.addEventListener("pointermove", (event) => { if (dragging) movePlayerTo(event); });
window.addEventListener("pointerup", () => { dragging = false; });

function movePlayerTo(event) {
  if (state !== "playing") return;
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * W;
  player.x = Math.max(ROAD_X + 6, Math.min(ROAD_X + ROAD_W - player.w - 6, x - player.w / 2));
}

startBtn.addEventListener("click", () => {
  if (state === "paused") togglePause();
  else startGame();
});
pauseBtn.addEventListener("click", togglePause);

resetGame();
requestAnimationFrame(loop);
