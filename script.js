const $ = id => document.getElementById(id);
const c = $('c'), ctx = c.getContext('2d');

let W = 0, H = 0, dpr = 1;
let currentGame = 'jugnu'; // 'jugnu' or 'sitare'
let playing = false, last = 0;
let target = null, keys = {};
let particles = [], bgStars = [];

// Scores from LocalStorage
let bestJugnu = +(localStorage.getItem('jugnu_best') || 0);
let bestSitare = +(localStorage.getItem('sitare_best') || 0);

// Theme Setup
const savedTheme = localStorage.getItem('arcade_theme') || 'dark';
if (savedTheme === 'light') {
  document.body.classList.add('light-mode');
  $('themeToggle').checked = false;
}

$('themeToggle').onchange = (e) => {
  const isDark = e.target.checked;
  document.body.classList.toggle('light-mode', !isDark);
  localStorage.setItem('arcade_theme', isDark ? 'dark' : 'light');
};

function updateMenuScores() {
  $('bestJugnuMenu').textContent = bestJugnu;
  $('bestSitareMenu').textContent = bestSitare;
}
updateMenuScores();

// Hamburger Menu Controls
function openMenu() {
  $('drawer').classList.add('open');
  $('overlay').classList.remove('hidden');
}
function closeMenu() {
  $('drawer').classList.remove('open');
  $('overlay').classList.add('hidden');
}
$('menuBtn').onclick = openMenu;
$('closeMenu').onclick = closeMenu;
$('overlay').onclick = closeMenu;

document.querySelectorAll('.menu-item').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.menu-item').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    switchGame(btn.dataset.game);
    closeMenu();
  };
});

$('resetBtn').onclick = () => {
  bestJugnu = 0; bestSitare = 0;
  localStorage.setItem('jugnu_best', 0);
  localStorage.setItem('sitare_best', 0);
  updateMenuScores();
};

// Resize Canvas
function size() {
  const r = c.getBoundingClientRect();
  dpr = devicePixelRatio || 1;
  W = r.width; H = r.height;
  c.width = W * dpr; c.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bgStars = Array.from({ length: 40 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: Math.random() * 1.8 + 0.5,
    p: Math.random() * Math.PI * 2
  }));
}
addEventListener('resize', size);
size();

// Helpers
const rnd = (a, b) => a + Math.random() * (b - a);
function circle(a, b, r, f) {
  ctx.fillStyle = f;
  ctx.beginPath();
  ctx.arc(a, b, r, 0, Math.PI * 2);
  ctx.fill();
}
function spawnParticles(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = rnd(40, 140);
    particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: rnd(0.3, 0.7), color, r: rnd(2, 4.5)
    });
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}
function drawParticles() {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    circle(p.x, p.y, p.r, p.color);
  }
  ctx.globalAlpha = 1;
}
function drawBg(t) {
  const isLight = document.body.classList.contains('light-mode');
  ctx.clearRect(0, 0, W, H);
  for (const s of bgStars) {
    ctx.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(t / 1000 + s.p));
    circle(s.x, s.y, s.r, isLight ? '#0284c7' : '#ffffff');
  }
  ctx.globalAlpha = 1;
}

// Input Handling
const getPoint = e => {
  const r = c.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};
c.onpointerdown = e => { c.setPointerCapture(e.pointerId); target = getPoint(e); };
c.onpointermove = e => { if (target) target = getPoint(e); };
c.onpointerup = c.onpointercancel = () => target = null;
onkeydown = e => {
  if (e.key.startsWith('Arrow') || e.key === ' ') {
    keys[e.key] = 1;
    e.preventDefault();
  }
};
onkeyup = e => delete keys[e.key];

// Game Switcher
function switchGame(name) {
  currentGame = name;
  playing = false;
  target = null; keys = {};
  particles = [];
  if (name === 'jugnu') {
    $('gameTitle').textContent = 'Jugnu ki Raat';
    $('t').textContent = 'Jugnu ki Raat';
    $('d').textContent = 'Screen dabaye rakho: jugnu chamkega aur ungli ki taraf udega. Os ki boondein aur Golden Shield khao. Chamgadad paas aaye to ungli utha lo!';
    $('hint').textContent = 'Keyboard: Arrow keys / Touch & Drag';
    $('barWrap').style.visibility = 'visible';
    $('stat1').textContent = 'Boondein: 0';
    $('stat2').textContent = 'Roshni: 100%';
  } else {
    $('gameTitle').textContent = 'Sitare Pakdo';
    $('t').textContent = 'Sitare Pakdo';
    $('d').textContent = 'Basket ko left-right hilao aur girte hue chamkile sitare pakdo. Lal patharon (meteors) se bachkar raho!';
    $('hint').textContent = 'Keyboard: Left/Right Arrows / Touch & Slide';
    $('barWrap').style.visibility = 'visible';
    $('stat1').textContent = 'Score: 0';
    $('stat2').textContent = 'Lives: 3';
  }
  $('go').textContent = 'Khelo';
  $('msg').hidden = false;
}

/* ===========================
   GAME 1: JUGNU KI RAAT
=========================== */
let me, drop, shieldItem, bats, score, energy, on = false, shieldTime = 0;

const newDrop = () => ({ x: rnd(25, W - 25), y: rnd(25, H - 25) });
const newShield = () => ({ x: rnd(30, W - 30), y: rnd(30, H - 30), active: true });
function newBat() {
  const l = Math.random() < 0.5;
  return { x: l ? -30 : W + 30, y: rnd(0, H), vx: l ? 60 : -60, vy: rnd(-30, 30) };
}

function startJugnu() {
  me = { x: W / 2, y: H / 2 };
  drop = newDrop();
  shieldItem = { x: -100, y: -100, active: false };
  bats = [newBat()];
  score = 0; energy = 100; shieldTime = 0;
  playing = true;
}

function stepJugnu(dt) {
  let dx = (keys.ArrowRight || 0) - (keys.ArrowLeft || 0);
  let dy = (keys.ArrowDown || 0) - (keys.ArrowUp || 0);
  if (target) { dx = target.x - me.x; dy = target.y - me.y; }
  on = !!target || dx !== 0 || dy !== 0;

  const len = Math.hypot(dx, dy);
  if (len > 3) {
    const speed = 190 + Math.min(score * 1.5, 60);
    me.x += (dx / len) * speed * dt;
    me.y += (dy / len) * speed * dt;
  }
  me.x = Math.max(10, Math.min(W - 10, me.x));
  me.y = Math.max(10, Math.min(H - 10, me.y));

  energy -= (on ? 6.5 : 2.5) * dt;
  if (shieldTime > 0) shieldTime -= dt;

  // Collect Dew Drop
  if (Math.hypot(me.x - drop.x, me.y - drop.y) < 22) {
    score++;
    energy = Math.min(100, energy + 25);
    spawnParticles(drop.x, drop.y, '#7ee8fa', 12);
    drop = newDrop();
    if (score % 4 === 0) bats.push(newBat());
    if (score % 6 === 0 && !shieldItem.active) shieldItem = newShield();
  }

  // Collect Shield Power-up
  if (shieldItem.active && Math.hypot(me.x - shieldItem.x, me.y - shieldItem.y) < 24) {
    shieldItem.active = false;
    shieldTime = 5;
    spawnParticles(me.x, me.y, '#ffd166', 18);
  }

  // Bats Logic
  for (const b of bats) {
    if (on && shieldTime <= 0) {
      const a = Math.atan2(me.y - b.y, me.x - b.x);
      const s = 65 + score * 3;
      b.vx += (Math.cos(a) * s - b.vx) * dt * 1.6;
      b.vy += (Math.sin(a) * s - b.vy) * dt * 1.6;
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < -40 || b.x > W + 40) b.vx = b.x < 0 ? Math.abs(b.vx) : -Math.abs(b.vx);
    if (b.y < 0 || b.y > H) b.vy = b.y < 0 ? Math.abs(b.vy) : -Math.abs(b.vy);

    if (on && shieldTime <= 0 && Math.hypot(me.x - b.x, me.y - b.y) < 20) {
      return endGame('Pakde gaye!', `Tumne ${score} boondein khayi.`);
    }
  }

  if (energy <= 0) return endGame('Roshni khatam!', `Tumne ${score} boondein khayi.`);

  $('stat1').textContent = 'Boondein: ' + score;
  $('stat2').textContent = shieldTime > 0 ? `Shield: ${Math.ceil(shieldTime)}s` : `Roshni: ${Math.max(0, Math.ceil(energy))}%`;
  $('barFill').style.width = Math.max(0, energy) + '%';
}

function drawJugnu(t) {
  if (on) {
    const g = ctx.createRadialGradient(me.x, me.y, 0, me.x, me.y, 45 + energy);
    g.addColorStop(0, '#ffe66d88'); g.addColorStop(1, '#ffe66d00');
    circle(me.x, me.y, 45 + energy, g);
  }
  // Dew Drop
  circle(drop.x, drop.y, 8 + Math.sin(t / 180) * 2, '#7ee8fa');
  circle(drop.x - 2, drop.y - 2, 2.5, '#ffffff');

  // Shield Power-up
  if (shieldItem.active) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(shieldItem.x, shieldItem.y, 12 + Math.sin(t / 150) * 2, 0, Math.PI * 2); ctx.stroke();
    circle(shieldItem.x, shieldItem.y, 5, '#ffd166');
  }

  // Bats
  for (const b of bats) {
    const f = Math.sin(t / 80) * 8;
    ctx.fillStyle = '#c77dff';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y - 4);
    ctx.lineTo(b.x - 22, b.y - 8 + f);
    ctx.lineTo(b.x - 8, b.y + 6);
    ctx.lineTo(b.x, b.y + 3);
    ctx.lineTo(b.x + 8, b.y + 6);
    ctx.lineTo(b.x + 22, b.y - 8 + f);
    ctx.fill();
    circle(b.x, b.y, 6, '#c77dff');
    circle(b.x - 2, b.y - 1, 1.5, '#fff');
    circle(b.x + 2, b.y - 1, 1.5, '#fff');
  }

  // Firefly
  if (shieldTime > 0) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(me.x, me.y, 16, 0, Math.PI * 2); ctx.stroke();
  }
  circle(me.x - 5, me.y - 5, 5, '#ffffff88');
  circle(me.x + 5, me.y - 5, 5, '#ffffff88');
  circle(me.x, me.y, 8, on ? '#ffe66d' : '#59658a');
}

/* ===========================
   GAME 2: SITARE PAKDO
=========================== */
let basket, falling, sScore, lives, spawnTimer;

function startSitare() {
  basket = { x: W / 2, w: Math.min(90, W * 0.22), h: 18 };
  falling = [];
  sScore = 0; lives = 3; spawnTimer = 0;
  playing = true;
}

function stepSitare(dt) {
  const dir = (keys.ArrowRight || 0) - (keys.ArrowLeft || 0);
  if (dir !== 0) basket.x += dir * 320 * dt;
  if (target) basket.x += (target.x - basket.x) * Math.min(1, dt * 15);
  basket.x = Math.max(basket.w / 2, Math.min(W - basket.w / 2, basket.x));

  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    const isBad = Math.random() < 0.28;
    falling.push({
      x: rnd(20, W - 20), y: -20,
      vy: rnd(130, 210) + sScore * 3,
      type: isBad ? 'bad' : 'star',
      r: isBad ? 12 : 10
    });
    spawnTimer = Math.max(0.35, 0.9 - sScore * 0.015);
  }

  const by = H - 36;
  for (let i = falling.length - 1; i >= 0; i--) {
    const f = falling[i];
    f.y += f.vy * dt;

    // Catch check
    if (f.y + f.r >= by && f.y - f.r <= by + basket.h &&
        f.x >= basket.x - basket.w / 2 && f.x <= basket.x + basket.w / 2) {
      if (f.type === 'star') {
        sScore++;
        spawnParticles(f.x, f.y, '#ffe66d', 10);
      } else {
        lives--;
        spawnParticles(f.x, f.y, '#ff4d6d', 14);
      }
      falling.splice(i, 1);
      continue;
    }

    if (f.y > H + 25) {
      falling.splice(i, 1);
    }
  }

  if (lives <= 0) return endGame('Game Over!', `Tumne ${sScore} sitare pakde.`);

  $('stat1').textContent = 'Score: ' + sScore;
  $('stat2').textContent = 'Lives: ' + '❤️'.repeat(lives);
  $('barFill').style.width = (lives / 3) * 100 + '%';
}

function drawSitare() {
  const by = H - 36;
  // Basket
  ctx.fillStyle = '#ffe66d';
  ctx.beginPath();
  ctx.roundRect(basket.x - basket.w / 2, by, basket.w, basket.h, 8);
  ctx.fill();

  // Falling Items
  for (const f of falling) {
    if (f.type === 'star') {
      circle(f.x, f.y, f.r, '#ffe66d');
      circle(f.x, f.y, f.r * 0.45, '#fff');
    } else {
      circle(f.x, f.y, f.r, '#ff4d6d');
    }
  }
}

/* ===========================
   COMMON START / END / LOOP
=========================== */
function startGame() {
  size();
  target = null; keys = {}; particles = [];
  if (currentGame === 'jugnu') startJugnu();
  else startSitare();
  $('msg').hidden = true;
  last = performance.now();
}

function endGame(title, text) {
  playing = false;
  if (currentGame === 'jugnu') {
    bestJugnu = Math.max(bestJugnu, score);
    localStorage.setItem('jugnu_best', bestJugnu);
    text += ` Sabse zyada: ${bestJugnu}`;
  } else {
    bestSitare = Math.max(bestSitare, sScore);
    localStorage.setItem('sitare_best', bestSitare);
    text += ` Sabse zyada: ${bestSitare}`;
  }
  updateMenuScores();
  $('t').textContent = title;
  $('d').textContent = text;
  $('go').textContent = 'Phir se khelo';
  $('msg').hidden = false;
}

$('go').onclick = startGame;

function loop(t) {
  const dt = Math.min((t - last) / 1000, 0.05);
  last = t;
  drawBg(t);
  if (playing) {
    if (currentGame === 'jugnu') {
      stepJugnu(dt);
      drawJugnu(t);
    } else {
      stepSitare(dt);
      drawSitare();
    }
    updateParticles(dt);
    drawParticles();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
