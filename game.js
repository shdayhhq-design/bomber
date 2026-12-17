const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.direction = 'rtl';

const grid = 32;
const viewW = canvas.width;
const viewH = canvas.height;
const playerColor = '#ffd400';
const maxBombsLimit = 4;
const maxRangeLimit = 5;
const maxSpeedLevel = 4;
const maxLives = 5;
const baseMoveDelay = 200;
const speedStep = 20;
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const ITEM_KINDS = ['bomb', 'range', 'speed'];

const ENEMY_TYPES = {
  slime: { hp: 1, period: 2, score: 100 },
  bat: { hp: 1, period: 1, score: 150 },
  tank: { hp: 2, period: 3, score: 300 },
  ghost: { hp: 1, period: 3, score: 200 }
};

const NEW_TYPE = { 3: 'bat', 5: 'tank', 7: 'ghost' };
const NEW_NOTE = {
  3: 'دوژمنی نوێ: شەمشەمەکوێرە (خێرا و ناڕێک)',
  5: 'دوژمنی نوێ: تانک (دوو جار بۆمی دەوێت)',
  7: 'دوژمنی نوێ: تارمایی (بە ناو دیواردا دەڕوات)'
};

const LEVELS = [
  { cols: 21, rows: 17, enemies: 3, chase: 0.30, sight: 4, speed: 700, items: 6, bricks: 0.35 },
  { cols: 23, rows: 19, enemies: 4, chase: 0.38, sight: 5, speed: 670, items: 6, bricks: 0.37 },
  { cols: 25, rows: 19, enemies: 5, chase: 0.45, sight: 6, speed: 640, items: 7, bricks: 0.38 },
  { cols: 27, rows: 21, enemies: 6, chase: 0.52, sight: 7, speed: 610, items: 7, bricks: 0.40 },
  { cols: 29, rows: 21, enemies: 7, chase: 0.59, sight: 8, speed: 580, items: 8, bricks: 0.42 },
  { cols: 31, rows: 23, enemies: 8, chase: 0.66, sight: 9, speed: 550, items: 8, bricks: 0.44 },
  { cols: 33, rows: 23, enemies: 8, chase: 0.73, sight: 10, speed: 520, items: 9, bricks: 0.45 },
  { cols: 35, rows: 25, enemies: 9, chase: 0.80, sight: 11, speed: 490, items: 9, bricks: 0.46 },
  { cols: 37, rows: 27, enemies: 10, chase: 0.87, sight: 12, speed: 460, items: 10, bricks: 0.47 },
  { cols: 39, rows: 27, enemies: 11, chase: 0.94, sight: 14, speed: 430, items: 10, bricks: 0.48 }
];

let levelNum = 1;
let levelToken = 0;
let cols = 21;
let rows = 17;
let worldW = cols * grid;
let worldH = rows * grid;
let map = [];
let grassCanvas = null;
let door = { r: 0, c: 0, visible: false };

let bombRange = 1;
let maxBombs = 1;
let speedLevel = 0;
let lastMove = 0;
let state = 'play';
let score = 0;
let lives = 3;
let invincibleUntil = 0;
let bannerUntil = 0;
let bannerSub = '';
let bannerNote = '';
let audioCtx = null;
let camX = 0;
let camY = 0;

const player = { r: 1, c: 1 };
const bombs = [];
const flames = [];
const enemies = [];
const items = [];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function seeded(n) {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

function moveDelay() {
  return baseMoveDelay - speedLevel * speedStep;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = arr[i];
    arr[i] = arr[j];
    arr[j] = t;
  }
  return arr;
}

function buildGrass() {
  const g = document.createElement('canvas');
  g.width = worldW;
  g.height = worldH;
  const gc = g.getContext('2d');

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * grid;
      const y = r * grid;

      gc.fillStyle = (r + c) % 2 === 0 ? '#43a047' : '#3b9640';
      gc.fillRect(x, y, grid, grid);

      for (let i = 0; i < 7; i++) {
        const seed = r * 100 + c * 7 + i;
        const px = x + 3 + seeded(seed) * 26;
        const py = y + 6 + seeded(seed * 3.1) * 22;
        const lean = (seeded(seed * 5.3) - 0.5) * 4;
        gc.strokeStyle = seeded(seed * 7.7) > 0.5 ? '#2e7d32' : '#7cb342';
        gc.lineWidth = 1.5;
        gc.beginPath();
        gc.moveTo(px, py + 3);
        gc.lineTo(px + lean, py - 3);
        gc.stroke();
      }

      if (seeded(r * 31 + c * 17) > 0.92) {
        const fx = x + 6 + seeded(r * 13 + c) * 20;
        const fy = y + 6 + seeded(r + c * 19) * 20;
        gc.fillStyle = seeded(r * 3 + c * 11) > 0.5 ? '#ffffff' : '#fff176';
        gc.beginPath();
        gc.arc(fx, fy, 2, 0, Math.PI * 2);
        gc.fill();
        gc.fillStyle = '#ff9800';
        gc.beginPath();
        gc.arc(fx, fy, 0.8, 0, Math.PI * 2);
        gc.fill();
      }
    }
  }
  return g;
}

function pickType(n) {
  const pool = ['slime', 'slime'];
  if (n >= 3) pool.push('bat');
  if (n >= 5) pool.push('tank');
  if (n >= 7) pool.push('ghost');
  if (n >= 9) pool.push('tank', 'ghost');
  return pool[Math.floor(Math.random() * pool.length)];
}

function initLevel(n) {
  levelNum = n;
  levelToken++;
  const cfg = LEVELS[n - 1];

  cols = cfg.cols;
  rows = cfg.rows;
  worldW = cols * grid;
  worldH = rows * grid;

  map = [];
  for (let r = 0; r < rows; r++) {
    map[r] = [];
    for (let c = 0; c < cols; c++) {
      const border = r === 0 || c === 0 || r === rows - 1 || c === cols - 1;
      const pillar = r % 2 === 0 && c % 2 === 0;
      const spawnArea = r <= 2 && c <= 2;
      if (border || pillar) {
        map[r][c] = 1;
      } else if (!spawnArea && Math.random() < cfg.bricks) {
        map[r][c] = 2;
      } else {
        map[r][c] = 0;
      }
    }
  }

  bombs.length = 0;
  flames.length = 0;
  enemies.length = 0;
  items.length = 0;

  const allBricks = [];
  const doorSpots = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (map[r][c] === 2) {
        allBricks.push({ r, c });
        if (r + c > 8) doorSpots.push({ r, c });
      }
    }
  }

  const pick = doorSpots[Math.floor(Math.random() * doorSpots.length)];
  door = { r: pick.r, c: pick.c, visible: false };

  const itemSpots = shuffle(allBricks.filter(b => !(b.r === door.r && b.c === door.c)));
  const count = Math.min(cfg.items, itemSpots.length);
  for (let i = 0; i < count; i++) {
    items.push({
      r: itemSpots[i].r,
      c: itemSpots[i].c,
      type: ITEM_KINDS[i % ITEM_KINDS.length],
      visible: false
    });
  }

  player.r = 1;
  player.c = 1;

  while (enemies.length < cfg.enemies) {
    const r = 1 + Math.floor(Math.random() * (rows - 2));
    const c = 1 + Math.floor(Math.random() * (cols - 2));
    const taken = enemies.some(e => e.r === r && e.c === c);
    if (map[r][c] === 0 && r + c > 12 && !taken) {
      let type = pickType(n);
      if (enemies.length === 0 && NEW_TYPE[n]) type = NEW_TYPE[n];
      enemies.push({
        r,
        c,
        type,
        hp: ENEMY_TYPES[type].hp,
        chasing: false,
        tick: Math.floor(Math.random() * 3),
        hitUntil: 0
      });
    }
  }

  grassCanvas = buildGrass();
  camX = 0;
  camY = 0;
  invincibleUntil = Date.now() + 2500;
  bannerUntil = Date.now() + 2200;
  bannerSub = '';
  bannerNote = NEW_NOTE[n] || '';
}

function beep(freq, dur) {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch (err) {}
}

function explosionSound() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const now = audioCtx.currentTime;
    const dur = 0.5;

    const len = Math.floor(audioCtx.sampleRate * dur);
    const buffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(100, now + dur);

    const noiseGain = audioCtx.createGain();
    noiseGain.gain.setValueAtTime(0.5, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, now + dur);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(audioCtx.destination);
    noise.start(now);

    const osc = audioCtx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.4);

    const boomGain = audioCtx.createGain();
    boomGain.gain.setValueAtTime(0.5, now);
    boomGain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);

    osc.connect(boomGain);
    boomGain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  } catch (err) {}
}

function bombAt(r, c) {
  return bombs.some(b => b.r === r && b.c === c);
}

function flameAt(r, c) {
  return flames.some(f => f.r === r && f.c === c);
}

function collectItems() {
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.visible && it.r === player.r && it.c === player.c) {
      if (it.type === 'bomb') {
        maxBombs = Math.min(maxBombs + 1, maxBombsLimit);
      } else if (it.type === 'range') {
        bombRange = Math.min(bombRange + 1, maxRangeLimit);
      } else {
        speedLevel = Math.min(speedLevel + 1, maxSpeedLevel);
      }
      score += 20;
      items.splice(i, 1);
      beep(900, 0.15);
    }
  }
}

function nextLevel() {
  const bonus = 500 + levelNum * 100;
  score += bonus;

  if (levelNum >= LEVELS.length) {
    state = 'win';
    beep(800, 0.5);
    return;
  }

  let sub = 'پاداشت: ' + bonus;
  if (levelNum % 2 === 0 && lives < maxLives) {
    lives++;
    sub += '  |  ژیانێک زیاد بوو';
  }
  sub += '  |  هێزەکان یەک پلە کەم بوون';

  maxBombs = Math.max(1, maxBombs - 1);
  bombRange = Math.max(1, bombRange - 1);
  speedLevel = Math.max(0, speedLevel - 1);

  beep(700, 0.1);
  setTimeout(() => beep(900, 0.15), 120);
  setTimeout(() => beep(1200, 0.2), 280);
  initLevel(levelNum + 1);
  bannerSub = sub;
}

function checkState() {
  if (state !== 'play') return;

  const now = Date.now();
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (flameAt(e.r, e.c) && now >= e.hitUntil) {
      e.hp--;
      e.hitUntil = now + 700;
      if (e.hp <= 0) {
        enemies.splice(i, 1);
        score += ENEMY_TYPES[e.type].score;
        beep(600, 0.15);
      } else {
        beep(400, 0.1);
      }
    }
  }

  const safe = now < invincibleUntil;
  const inFire = flameAt(player.r, player.c);
  const touched = enemies.some(e => e.r === player.r && e.c === player.c);

  if ((inFire || touched) && !safe) {
    lives--;
    if (lives <= 0) {
      state = 'lose';
      beep(150, 0.6);
      return;
    }
    beep(200, 0.3);
    player.r = 1;
    player.c = 1;
    invincibleUntil = Date.now() + 2000;
  }

  const onDoor = door.visible && player.r === door.r && player.c === door.c;
  if (onDoor && enemies.length === 0) {
    nextLevel();
  }
}

function move(dr, dc) {
  if (state !== 'play') return;
  const now = Date.now();
  if (now - lastMove < moveDelay()) return;

  const nr = player.r + dr;
  const nc = player.c + dc;
  if (map[nr][nc] === 0 && !bombAt(nr, nc)) {
    player.r = nr;
    player.c = nc;
    lastMove = now;
    collectItems();
  }
  checkState();
  draw();
}

function placeBomb() {
  if (state !== 'play') return;
  if (bombs.length >= maxBombs) return;
  if (bombAt(player.r, player.c)) return;
  const bomb = {
    r: player.r,
    c: player.c,
    placedAt: Date.now(),
    token: levelToken,
    done: false
  };
  bombs.push(bomb);
  beep(300, 0.1);
  setTimeout(() => explode(bomb), 2000);
  draw();
}

function explode(bomb) {
  if (bomb.token !== levelToken) return;
  if (bomb.done) return;
  bomb.done = true;

  const bi = bombs.indexOf(bomb);
  if (bi >= 0) bombs.splice(bi, 1);

  const cells = [{ r: bomb.r, c: bomb.c }];

  for (const [dr, dc] of DIRS) {
    for (let i = 1; i <= bombRange; i++) {
      const r = bomb.r + dr * i;
      const c = bomb.c + dc * i;
      if (map[r][c] === 1) break;
      cells.push({ r, c });
      if (map[r][c] === 2) {
        map[r][c] = 0;
        score += 10;
        if (door.r === r && door.c === c) door.visible = true;
        for (const it of items) {
          if (it.r === r && it.c === c) it.visible = true;
        }
        break;
      }
    }
  }

  explosionSound();
  flames.push(...cells);

  for (const cell of cells) {
    const other = bombs.find(b => b.r === cell.r && b.c === cell.c && !b.done);
    if (other) setTimeout(() => explode(other), 80);
  }

  checkState();
  draw();

  setTimeout(() => {
    for (const cell of cells) {
      const fi = flames.indexOf(cell);
      if (fi >= 0) flames.splice(fi, 1);
    }
    draw();
  }, 400);
}

function chaseStep(e, maxDist, pass) {
  const key = (r, c) => r * cols + c;
  const start = key(e.r, e.c);
  const dist = {};
  const prev = {};
  dist[start] = 0;
  prev[start] = null;
  const queue = [{ r: e.r, c: e.c }];
  let found = null;

  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.r === player.r && cur.c === player.c) {
      found = cur;
      break;
    }
    const d = dist[key(cur.r, cur.c)];
    if (d >= maxDist) continue;
    for (const [dr, dc] of DIRS) {
      const nr = cur.r + dr;
      const nc = cur.c + dc;
      const k = key(nr, nc);
      const cell = map[nr][nc];
      if (cell === 1) continue;
      if (cell === 2 && !pass) continue;
      if (bombAt(nr, nc) || flameAt(nr, nc)) continue;
      if (dist[k] !== undefined) continue;
      dist[k] = d + 1;
      prev[k] = { r: cur.r, c: cur.c };
      queue.push({ r: nr, c: nc });
    }
  }

  if (!found) return null;

  let cur = found;
  while (true) {
    const p = prev[key(cur.r, cur.c)];
    if (p === null) return null;
    if (key(p.r, p.c) === start) return cur;
    cur = p;
  }
}

function moveEnemies() {
  if (state !== 'play') return;
  if (Date.now() < bannerUntil) return;

  const cfg = LEVELS[levelNum - 1];

  for (const e of enemies) {
    e.tick++;
    if (e.tick % ENEMY_TYPES[e.type].period !== 0) continue;

    let chance = cfg.chase;
    let sight = cfg.sight;
    let pass = false;

    if (e.type === 'bat') {
      chance = cfg.chase * 0.5;
    }
    if (e.type === 'ghost') {
      chance = Math.min(1, cfg.chase + 0.2);
      sight = cfg.sight + 4;
      pass = true;
    }

    let step = null;
    if (Math.random() < chance) {
      step = chaseStep(e, sight, pass);
    }
    e.chasing = step !== null;

    if (!step) {
      const [dr, dc] = DIRS[Math.floor(Math.random() * 4)];
      const nr = e.r + dr;
      const nc = e.c + dc;
      const cell = map[nr][nc];
      const okCell = pass ? cell !== 1 : cell === 0;
      if (okCell && !bombAt(nr, nc) && !flameAt(nr, nc)) {
        step = { r: nr, c: nc };
      }
    }

    if (step) {
      const crowded = enemies.some(o => o !== e && o.r === step.r && o.c === step.c);
      if (!crowded) {
        e.r = step.r;
        e.c = step.c;
      }
    }
  }

  checkState();
}

function enemyLoop() {
  moveEnemies();
  setTimeout(enemyLoop, LEVELS[levelNum - 1].speed * 0.5);
}

function updateCamera() {
  const tx = clamp(player.c * grid + grid / 2 - viewW / 2, 0, worldW - viewW);
  const ty = clamp(player.r * grid + grid / 2 - viewH / 2, 0, worldH - viewH);
  camX += (tx - camX) * 0.2;
  camY += (ty - camY) * 0.2;
}

function loop() {
  updateCamera();
  draw();
  requestAnimationFrame(loop);
}

function drawBrick(x, y, base, line) {
  ctx.fillStyle = base;
  ctx.fillRect(x, y, grid, grid);
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const yy = y + i * 8;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.lineTo(x + grid, yy);
    ctx.stroke();
    const offset = i % 2 === 0 ? 0 : 8;
    for (let xx = x + offset; xx < x + grid; xx += 16) {
      ctx.beginPath();
      ctx.moveTo(xx, yy);
      ctx.lineTo(xx, yy + 8);
      ctx.stroke();
    }
  }
}

function drawStone(x, y) {
  ctx.fillStyle = '#7a7a7a';
  ctx.fillRect(x, y, grid, grid);
  ctx.fillStyle = '#a8a8a8';
  ctx.fillRect(x, y, grid, 4);
  ctx.fillRect(x, y, 4, grid);
  ctx.fillStyle = '#4a4a4a';
  ctx.fillRect(x, y + grid - 4, grid, 4);
  ctx.fillRect(x + grid - 4, y, 4, grid);
}

function drawDoor() {
  const x = door.c * grid;
  const y = door.r * grid;
  const open = enemies.length === 0;

  ctx.fillStyle = '#6d4c41';
  ctx.fillRect(x + 3, y + 2, 26, 28);

  if (open) {
    const glow = 0.6 + Math.sin(Date.now() / 150) * 0.3;
    ctx.fillStyle = 'rgba(0, 230, 118, ' + glow + ')';
  } else {
    ctx.fillStyle = '#212121';
  }
  ctx.fillRect(x + 7, y + 6, 18, 24);

  ctx.fillStyle = '#ffd54f';
  ctx.beginPath();
  ctx.arc(x + 22, y + 19, 2, 0, Math.PI * 2);
  ctx.fill();

  if (!open) {
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '14px sans-serif';
    ctx.fillText('🔒', x + 16, y + 18);
    ctx.textBaseline = 'alphabetic';
  }
}

function drawItem(it) {
  const x = it.c * grid;
  const y = it.r * grid;
  const cx = x + grid / 2;
  const bob = Math.sin(Date.now() / 200) * 2;
  const cy = y + grid / 2 + bob;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, y + 29, 9, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  let color = '#c62828';
  let icon = '🔥';
  if (it.type === 'bomb') {
    color = '#1565c0';
    icon = '💣';
  } else if (it.type === 'speed') {
    color = '#2e7d32';
    icon = '👟';
  }

  ctx.fillStyle = color;
  ctx.fillRect(cx - 11, cy - 11, 22, 22);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - 11, cy - 11, 22, 22);

  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '14px sans-serif';
  ctx.fillText(icon, cx, cy + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawPlayer(x, y) {
  const cx = x + grid / 2;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, y + 29, 11, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#333';
  ctx.fillRect(cx - 8, y + 25, 6, 4);
  ctx.fillRect(cx + 2, y + 25, 6, 4);

  ctx.fillStyle = playerColor;
  ctx.fillRect(cx - 7, y + 16, 14, 10);
  ctx.fillRect(cx - 10, y + 17, 3, 6);
  ctx.fillRect(cx + 7, y + 17, 3, 6);

  ctx.fillStyle = '#ffe0bd';
  ctx.beginPath();
  ctx.arc(cx, y + 12, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = playerColor;
  ctx.beginPath();
  ctx.arc(cx, y + 11, 9, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = '#fff';
  ctx.fillRect(cx - 1, y + 2, 2, 3);
  ctx.beginPath();
  ctx.arc(cx, y + 2, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#000';
  ctx.fillRect(cx - 4, y + 12, 2, 4);
  ctx.fillRect(cx + 2, y + 12, 2, 4);
}

function drawSlime(x, y, chasing) {
  const cx = x + grid / 2;
  const bob = Math.sin(Date.now() / 150) * 1.5;
  const cy = y + 17 + bob;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, y + 29, 10, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = chasing ? '#b71c1c' : '#ef5350';
  ctx.beginPath();
  ctx.arc(cx, cy, 12, Math.PI, 0);
  ctx.lineTo(cx + 12, cy + 9);
  ctx.lineTo(cx + 6, cy + 6);
  ctx.lineTo(cx, cy + 9);
  ctx.lineTo(cx - 6, cy + 6);
  ctx.lineTo(cx - 12, cy + 9);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.beginPath();
  ctx.ellipse(cx - 6, cy - 7, 4, 2, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cx - 4, cy - 2, 4, 0, Math.PI * 2);
  ctx.arc(cx + 4, cy - 2, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = chasing ? '#d50000' : '#000';
  ctx.beginPath();
  ctx.arc(cx - 4, cy - 1, 2, 0, Math.PI * 2);
  ctx.arc(cx + 4, cy - 1, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#000';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy - 8);
  ctx.lineTo(cx - 2, cy - 5);
  ctx.moveTo(cx + 8, cy - 8);
  ctx.lineTo(cx + 2, cy - 5);
  ctx.stroke();

  ctx.fillStyle = '#000';
  ctx.fillRect(cx - 4, cy + 3, 8, 2);
}

function drawBat(x, y) {
  const cx = x + grid / 2;
  const flap = Math.sin(Date.now() / 60);
  const bob = Math.sin(Date.now() / 120) * 3;
  const cy = y + 14 + bob;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, y + 29, 8, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#4a148c';
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy);
  ctx.lineTo(cx - 15, cy - 8 + flap * 6);
  ctx.lineTo(cx - 12, cy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 4, cy);
  ctx.lineTo(cx + 15, cy - 8 + flap * 6);
  ctx.lineTo(cx + 12, cy + 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#7b1fa2';
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx - 6, cy - 5);
  ctx.lineTo(cx - 4, cy - 11);
  ctx.lineTo(cx - 1, cy - 6);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 6, cy - 5);
  ctx.lineTo(cx + 4, cy - 11);
  ctx.lineTo(cx + 1, cy - 6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffeb3b';
  ctx.beginPath();
  ctx.arc(cx - 3, cy - 1, 2, 0, Math.PI * 2);
  ctx.arc(cx + 3, cy - 1, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(cx - 2, cy + 4);
  ctx.lineTo(cx - 1, cy + 7);
  ctx.lineTo(cx, cy + 4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx, cy + 4);
  ctx.lineTo(cx + 1, cy + 7);
  ctx.lineTo(cx + 2, cy + 4);
  ctx.closePath();
  ctx.fill();
}

function drawTank(x, y, e) {
  const cx = x + grid / 2;
  const cy = y + 16;
  const flash = Date.now() < e.hitUntil && Math.floor(Date.now() / 80) % 2 === 0;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, y + 30, 13, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#33691e';
  ctx.fillRect(cx - 11, cy + 10, 8, 4);
  ctx.fillRect(cx + 3, cy + 10, 8, 4);

  ctx.fillStyle = flash ? '#ffffff' : (e.hp > 1 ? '#2e7d32' : '#7cb342');
  ctx.fillRect(cx - 12, cy - 8, 24, 19);

  ctx.fillStyle = '#607d8b';
  ctx.fillRect(cx - 13, cy - 12, 26, 7);
  ctx.fillStyle = '#90a4ae';
  ctx.fillRect(cx - 13, cy - 12, 26, 2);

  ctx.fillStyle = '#fff';
  ctx.fillRect(cx - 7, cy - 2, 5, 5);
  ctx.fillRect(cx + 2, cy - 2, 5, 5);
  ctx.fillStyle = '#d50000';
  ctx.fillRect(cx - 5, cy - 1, 2, 3);
  ctx.fillRect(cx + 4, cy - 1, 2, 3);

  ctx.fillStyle = '#000';
  ctx.fillRect(cx - 5, cy + 6, 10, 2);

  if (e.hp <= 1) {
    ctx.strokeStyle = '#1b1b1b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy - 5);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx - 2, cy + 5);
    ctx.stroke();
  }
}

function drawGhost(x, y, e) {
  const cx = x + grid / 2;
  const cy = y + 16 + Math.sin(Date.now() / 200) * 2;
  const inBrick = map[e.r][e.c] === 2;

  ctx.globalAlpha = inBrick ? 0.55 : 0.85;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.beginPath();
  ctx.ellipse(cx, y + 29, 9, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e1f5fe';
  ctx.beginPath();
  ctx.arc(cx, cy, 11, Math.PI, 0);
  ctx.lineTo(cx + 11, cy + 12);
  ctx.lineTo(cx + 7, cy + 9);
  ctx.lineTo(cx + 3.5, cy + 12);
  ctx.lineTo(cx, cy + 9);
  ctx.lineTo(cx - 3.5, cy + 12);
  ctx.lineTo(cx - 7, cy + 9);
  ctx.lineTo(cx - 11, cy + 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#81d4fa';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#263238';
  ctx.beginPath();
  ctx.ellipse(cx - 4, cy - 2, 2.5, 3.5, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 4, cy - 2, 2.5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy + 5, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 1;
}

function drawEnemy(e) {
  const x = e.c * grid;
  const y = e.r * grid;
  if (e.type === 'bat') drawBat(x, y);
  else if (e.type === 'tank') drawTank(x, y, e);
  else if (e.type === 'ghost') drawGhost(x, y, e);
  else drawSlime(x, y, e.chasing);
}

function drawBomb(b) {
  const x = b.c * grid;
  const y = b.r * grid;
  const cx = x + grid / 2;
  const cy = y + grid / 2;

  const t = Math.min((Date.now() - b.placedAt) / 2000, 1);
  const phase = (Date.now() - b.placedAt) / (90 - 50 * t);
  const radius = 10 * (1 + 0.1 * Math.sin(phase));

  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, y + 29, 10, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(cx, cy + 3, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.arc(cx - 4, cy - 1, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#555';
  ctx.fillRect(cx - 3, cy - 9, 6, 3);

  ctx.strokeStyle = '#8d6e63';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 9);
  ctx.quadraticCurveTo(cx + 4, cy - 14, cx + 9, cy - 12);
  ctx.stroke();

  const spark = 3 + Math.sin(Date.now() / 40) * 1.5;
  ctx.fillStyle = '#ff6d00';
  ctx.beginPath();
  ctx.arc(cx + 9, cy - 12, spark + 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffeb3b';
  ctx.beginPath();
  ctx.arc(cx + 9, cy - 12, spark, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlame(x, y) {
  const cx = x + grid / 2;
  const cy = y + grid / 2;
  const flicker = Math.sin(Date.now() / 40 + x + y) * 2;

  ctx.fillStyle = '#ff6d00';
  ctx.fillRect(x, y, grid, grid);

  ctx.fillStyle = '#ffab00';
  ctx.beginPath();
  ctx.arc(cx, cy, 12 + flicker, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff59d';
  ctx.beginPath();
  ctx.arc(cx, cy, 7 + flicker * 0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fill();
}

function draw() {
  const cx0 = Math.round(camX);
  const cy0 = Math.round(camY);

  ctx.save();
  ctx.translate(-cx0, -cy0);

  ctx.drawImage(grassCanvas, cx0, cy0, viewW, viewH, cx0, cy0, viewW, viewH);

  const r0 = Math.max(0, Math.floor(cy0 / grid));
  const r1 = Math.min(rows - 1, Math.floor((cy0 + viewH) / grid));
  const c0 = Math.max(0, Math.floor(cx0 / grid));
  const c1 = Math.min(cols - 1, Math.floor((cx0 + viewW) / grid));

  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const x = c * grid;
      const y = r * grid;
      if (map[r][c] === 1) {
        drawStone(x, y);
      } else if (map[r][c] === 2) {
        drawBrick(x, y, '#b5532e', '#6e2d14');
      } else if (r > 0 && map[r - 1][c] !== 0) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.fillRect(x, y, grid, 6);
      }
    }
  }

  if (door.visible) drawDoor();

  for (const it of items) {
    if (it.visible) drawItem(it);
  }

  for (const f of flames) {
    drawFlame(f.c * grid, f.r * grid);
  }

  for (const b of bombs) {
    drawBomb(b);
  }

  for (const e of enemies) {
    drawEnemy(e);
  }

  const blinkHidden = Date.now() < invincibleUntil && Math.floor(Date.now() / 150) % 2 === 0;
  if (state !== 'lose' && !blinkHidden) {
    drawPlayer(player.c * grid, player.r * grid);
  }

  ctx.restore();

  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(0, 0, viewW, 38);
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('خاڵ: ' + score, viewW - 10, 16);
  ctx.textAlign = 'center';
  ctx.fillText('قۆناغ ' + levelNum + '/' + LEVELS.length, viewW / 2, 16);
  ctx.textAlign = 'left';
  ctx.fillText('ژیان: ' + lives, 10, 16);

  let hint = 'دوژمن: ' + enemies.length;
  if (enemies.length === 0 && !door.visible) hint = 'دەرگای شاراوە بدۆزەرەوە!';
  if (enemies.length === 0 && door.visible) hint = 'بڕۆ بۆ دەرگاکە!';
  ctx.textAlign = 'center';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(
    'بۆم: ' + maxBombs + '   مەودا: ' + bombRange + '   خێرایی: ' + speedLevel + '   ' + hint,
    viewW / 2,
    32
  );

  if (Date.now() < bannerUntil && state === 'play') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(0, viewH / 2 - 55, viewW, 135);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 36px sans-serif';
    ctx.fillText('قۆناغی ' + levelNum, viewW / 2, viewH / 2 - 8);
    ctx.font = '14px sans-serif';
    ctx.fillText('هەموو دوژمنەکان بکوژە، پاشان دەرگای شاراوە بدۆزەرەوە', viewW / 2, viewH / 2 + 22);
    if (bannerSub) {
      ctx.fillStyle = '#ffd54f';
      ctx.fillText(bannerSub, viewW / 2, viewH / 2 + 44);
    }
    if (bannerNote) {
      ctx.fillStyle = '#ff8a80';
      ctx.fillText(bannerNote, viewW / 2, viewH / 2 + 66);
    }
  }

  if (state !== 'play') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(state === 'win' ? 'سەرکەوتیت!' : 'یاری تەواو بوو', viewW / 2, viewH / 2 - 10);
    ctx.font = '20px sans-serif';
    if (state === 'win') {
      ctx.fillText('هەموو ' + LEVELS.length + ' قۆناغەکان تەواو کران!', viewW / 2, viewH / 2 + 20);
    } else {
      ctx.fillText('گەیشتیتە قۆناغی ' + levelNum, viewW / 2, viewH / 2 + 20);
    }
    ctx.fillText('خاڵ: ' + score, viewW / 2, viewH / 2 + 48);
    ctx.fillText('بۆ دووبارە یاریکردنەوە دەستلێبدە', viewW / 2, viewH / 2 + 78);
  }
}

canvas.addEventListener('click', () => {
  if (state !== 'play') location.reload();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp') move(-1, 0);
  if (e.key === 'ArrowDown') move(1, 0);
  if (e.key === 'ArrowLeft') move(0, -1);
  if (e.key === 'ArrowRight') move(0, 1);
  if (e.key === ' ') placeBomb();
});

initLevel(1);
enemyLoop();
loop();
