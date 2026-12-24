const gallery = document.querySelector('#screenshots');
const frame = gallery.querySelector('.slides');
const slides = [...frame.querySelectorAll('picture')];
const controls = gallery.querySelector('.controls');
const autoplay = controls.querySelector('.autoplay');
const announcement = gallery.querySelector('[data-announcement]');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let current = 0;
let rotating = !motion.matches;
let inView = true;
let timer;
let drag;
let request = 0;

const dots = slides.map((slide, index) => {
  const dot = document.createElement('button');
  dot.type = 'button';
  dot.setAttribute('aria-label', `Show screenshot ${index + 1} of ${slides.length}`);
  dot.addEventListener('click', () => show(index));
  controls.querySelector('.dots').append(dot);
  return dot;
});

function schedule() {
  clearTimeout(timer);
  autoplay.classList.toggle('paused', !rotating);
  autoplay.setAttribute('aria-label', rotating ? 'Pause slideshow' : 'Play slideshow');
  if (rotating && inView && !document.hidden && !drag) {
    timer = setTimeout(() => show(current + 1, true), 8000);
  }
}

async function show(index, automatic = false) {
  const id = ++request;
  if (!automatic) rotating = false;
  schedule();
  const next = (index + slides.length) % slides.length;
  const image = slides[next].querySelector('img');
  if (!image.hasAttribute('src')) image.src = image.dataset.src;
  try {
    // Keep the current picture visible until its replacement is ready.
    await image.decode();
  } catch {
    if (id !== request) return;
    if (!automatic) announcement.textContent = 'Screenshot unavailable.';
    return;
  }
  if (id !== request) return;
  slides[current].classList.remove('active');
  slides[current].setAttribute('aria-hidden', 'true');
  dots[current].removeAttribute('aria-current');
  current = next;
  slides[current].classList.add('active');
  slides[current].removeAttribute('aria-hidden');
  dots[current].setAttribute('aria-current', 'true');
  if (!automatic) announcement.textContent = image.alt;
  schedule();
}

function setRotation(enabled) {
  rotating = enabled;
  if (!enabled) request++;
  schedule();
}

dots[0].setAttribute('aria-current', 'true');
controls.hidden = false;
controls.querySelector('.previous').addEventListener('click', () => show(current - 1));
controls.querySelector('.next').addEventListener('click', () => show(current + 1));
autoplay.addEventListener('click', () => setRotation(!rotating));
gallery.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    show(current + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});
gallery.addEventListener('focusin', (event) => {
  if (event.target !== autoplay && event.target.matches(':focus-visible')) setRotation(false);
});
frame.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || !event.isPrimary) return;
  frame.setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  schedule();
});
frame.addEventListener('pointerup', (event) => {
  if (drag?.id !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  drag = null;
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
    show(current + (dx > 0 ? -1 : 1));
  } else if (Math.hypot(dx, dy) < 10) {
    show(current + 1);
  } else {
    schedule();
  }
});
frame.addEventListener('lostpointercapture', () => {
  drag = null;
  schedule();
});
motion.addEventListener('change', () => setRotation(!motion.matches));
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    schedule();
  }).observe(frame);
}
document.addEventListener('visibilitychange', schedule);
schedule();

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const stamp = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const stats = document.querySelector('.stats');
const updated = document.querySelector('[data-updated]');
const players = document.querySelector('[data-players]');
const minute = 60000;
let snapshotTime = 0;
let lastFetch = 0;

function updatePlayerVisibility() {
  players.hidden = Date.now() - snapshotTime >= 120 * minute;
}

function renderSnapshot({ game, group, refreshedAt }) {
  const date = Date.parse(refreshedAt);
  if (!Number.isFinite(date) || date < snapshotTime || game?.universeId !== 2233937689 ||
      group?.id !== 34562627) throw new Error('Unexpected snapshot');
  const metrics = [game.playing, game.visits, game.favorites, game.upVotes, game.downVotes, group.members];
  if (!metrics.every(value => Number.isSafeInteger(value) && value >= 0)) throw new Error('Invalid statistics');

  const votes = game.upVotes + game.downVotes;
  const values = {
    playing: game.playing.toLocaleString('en-GB'),
    visits: compact.format(game.visits),
    favorites: compact.format(game.favorites),
    rating: votes ? `${Math.round(100 * game.upVotes / votes)}%` : '—'
  };
  for (const [name, value] of Object.entries(values)) {
    document.querySelector(`[data-stat="${name}"]`).textContent = value;
  }
  document.querySelector('[data-members]').textContent = `${compact.format(group.members)} members`;
  document.querySelector('[data-game-name]').textContent = game.name || 'Water Physics';
  document.querySelector('[data-description]').textContent = game.description || '';
  const modified = Date.parse(game.updated);
  document.querySelector('[data-game-updated]').textContent = Number.isFinite(modified)
    ? `Game updated ${new Date(modified).toLocaleDateString('en-GB', { dateStyle: 'long' })}` : '';
  snapshotTime = date;
  updated.dateTime = refreshedAt;
  updated.textContent = `Statistics recorded ${stamp.format(date)}`;
  stats.title = updated.textContent;
  updatePlayerVisibility();
  stats.hidden = false;
}

async function refresh() {
  updatePlayerVisibility();
  if (document.hidden || Date.now() - lastFetch < 10 * minute) return;
  lastFetch = Date.now();
  try {
    const response = await fetch('data/roblox.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('Snapshot unavailable');
    renderSnapshot(await response.json());
  } catch {
    // Keep the last valid snapshot, or leave the stats hidden until one loads.
  }
}

document.querySelector('[data-year]').textContent = new Date().getFullYear();
document.addEventListener('visibilitychange', refresh);
setInterval(refresh, minute);
refresh();
