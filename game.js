const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const grid = 32;
const cols = 15;
const rows = 13;

const map = [];
for (let r = 0; r < rows; r++) {
  map[r] = [];
  for (let c = 0; c < cols; c++) {
    const border = r === 0 || c === 0 || r === rows - 1 || c === cols - 1;
    const pillar = r % 2 === 0 && c % 2 === 0;
    map[r][c] = (border || pillar) ? 1 : 0;
  }
}

function draw() {
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = map[r][c] === 1 ? '#666' : '#2a7a2a';
      ctx.fillRect(c * grid, r * grid, grid, grid);
    }
  }
}

draw();
