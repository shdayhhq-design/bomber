const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const grid = 32;
const cols = 15;
const rows = 13;
const playerColor = '#ffd400';
const bombRange = 2;
const enemyCount = 3;

const map = [];
for (let r = 0; r < rows; r++) {
  map[r] = [];
  for (let c = 0; c < cols; c++) {
    const border = r === 0 || c === 0 || r === rows - 1 || c === cols - 1;
    const pillar = r % 2 === 0 && c % 2 === 0;
    const spawnArea = r <= 2 && c <= 2;
    if (border || pillar) {
      map[r][c] = 1;
    } else if (!spawnArea && Math.random() < 0.4) {
      map[r][c] = 2;
    } else {
      map[r][c] = 0;
    }
  }
}

const player = { r: 1, c: 1 };
const bombs = [];
const flames = [];
const enemies = [];
let state = 'play';

while (enemies.length < enemyCount) {
  const r = 1 + Math.floor(Math.random() * (rows - 2));
  const c = 1 + Math.floor(Math.random() * (cols - 2));
  const taken = enemies.some(e => e.r === r && e.c === c);
  if (map[r][c] === 0 && r + c > 10 && !taken) {
    enemies.push({ r, c });
  }
}

function bombAt(r, c) {
  return bombs.some(b => b.r === r && b.c === c);
}

function checkState() {
  if (state !== 'play') return;

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (flames.some(f => f.r === e.r && f.c === e.c)) {
      enemies.splice(i, 1);
    }
  }

  const inFire = flames.some(f => f.r === player.r && f.c === player.c);
  const touched = enemies.some(e => e.r === player.r && e.c === player.c);
  if (inFire || touched) {
    state = 'lose';
  } else if (enemies.length === 0) {
    state = 'win';
  }
}

function move(dr, dc) {
  if (state !== 'play') return;
  const nr = player.r + dr;
  const nc = player.c + dc;
  if (map[nr][nc] === 0) {
    player.r = nr;
    player.c = nc;
  }
  checkState();
  draw();
}

function placeBomb() {
  if (state !== 'play') return;
  if (bombAt(player.r, player.c)) return;
  const bomb = { r: player.r, c: player.c };
  bombs.push(bomb);
  setTimeout(() => explode(bomb), 2000);
  draw();
}

function explode(bomb) {
  bombs.splice(bombs.indexOf(bomb), 1);
  const cells = [{ r: bomb.r, c: bomb.c }];
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  for (const [dr, dc] of dirs) {
    for (let i = 1; i <= bombRange; i++) {
      const r = bomb.r + dr * i;
      const c = bomb.c + dc * i;
      if (map[r][c] === 1) break;
      cells.push({ r, c });
      if (map[r][c] === 2) {
        map[r][c] = 0;
        break;
      }
    }
  }

  flames.push(...cells);
  checkState();
  draw();

  setTimeout(() => {
    for (const cell of cells) {
      flames.splice(flames.indexOf(cell), 1);
    }
    draw();
  }, 400);
}

function moveEnemies() {
  if (state !== 'play') return;
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const e of enemies) {
    const [dr, dc] = dirs[Math.floor(Math.random() * 4)];
    const nr = e.r + dr;
    const nc = e.c + dc;
    const free = map[nr][nc] === 0 && !bombAt(nr, nc);
    const crowded = enemies.some(o => o !== e && o.r === nr && o.c === nc);
    if (free && !crowded) {
      e.r = nr;
      e.c = nc;
    }
  }
  checkState();
  draw();
}

setInterval(moveEnemies, 500);

function draw() {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (map[r][c] === 1) ctx.fillStyle = '#666';
      else if (map[r][c] === 2) ctx.fillStyle = '#a0522d';
      else ctx.fillStyle = '#2a7a2a';
      ctx.fillRect(c * grid, r * grid, grid, grid);
    }
  }

  ctx.fillStyle = '#ff8c00';
  for (const f of flames) {
    ctx.fillRect(f.c * grid, f.r * grid, grid, grid);
  }

  ctx.fillStyle = '#111';
  for (const b of bombs) {
    ctx.beginPath();
    ctx.arc(b.c * grid + grid / 2, b.r * grid + grid / 2, grid / 2 - 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#d32f2f';
  for (const e of enemies) {
    ctx.beginPath();
    ctx.arc(e.c * grid + grid / 2, e.r * grid + grid / 2, grid / 2 - 4, 0, Math.PI * 2);
    ctx.fill();
  }

  if (state !== 'lose') {
    ctx.fillStyle = playerColor;
    ctx.fillRect(player.c * grid + 4, player.r * grid + 4, grid - 8, grid - 8);
  }

  if (state !== 'play') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(state === 'win' ? 'YOU WIN!' : 'GAME OVER', canvas.width / 2, canvas.height / 2);
    ctx.font = '20px sans-serif';
    ctx.fillText('Tap to restart', canvas.width / 2, canvas.height / 2 + 40);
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

draw();
