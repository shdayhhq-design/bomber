const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const grid = 32;
const cols = 15;
const rows = 13;
const playerColor = '#ffd400';

const map = [];
for (let r = 0; r < rows; r++) {
  map[r] = [];
  for (let c = 0; c < cols; c++) {
    const border = r === 0 || c === 0 || r === rows - 1 || c === cols - 1;
    const pillar = r % 2 === 0 && c % 2 === 0;
    map[r][c] = (border || pillar) ? 1 : 0;
  }
}

const player = { r: 1, c: 1 };
const bombs = [];

function move(dr, dc) {
  const nr = player.r + dr;
  const nc = player.c + dc;
  if (map[nr][nc] === 0) {
    player.r = nr;
    player.c = nc;
  }
  draw();
}

function placeBomb() {
  const already = bombs.some(b => b.r === player.r && b.c === player.c);
  if (already) return;
  const bomb = { r: player.r, c: player.c };
  bombs.push(bomb);
  setTimeout(() => {
    bombs.splice(bombs.indexOf(bomb), 1);
    draw();
  }, 2000);
  draw();
}

function draw() {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = map[r][c] === 1 ? '#666' : '#2a7a2a';
      ctx.fillRect(c * grid, r * grid, grid, grid);
    }
  }

  ctx.fillStyle = '#111';
  for (const b of bombs) {
    ctx.beginPath();
    ctx.arc(b.c * grid + grid / 2, b.r * grid + grid / 2, grid / 2 - 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = playerColor;
  ctx.fillRect(player.c * grid + 4, player.r * grid + 4, grid - 8, grid - 8);
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp') move(-1, 0);
  if (e.key === 'ArrowDown') move(1, 0);
  if (e.key === 'ArrowLeft') move(0, -1);
  if (e.key === 'ArrowRight') move(0, 1);
  if (e.key === ' ') placeBomb();
});

draw();
