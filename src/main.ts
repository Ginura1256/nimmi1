import './style.css';
import { createInitialMemories, loadManifestMemories, pickSpotForCustomPhoto } from './photos';
import { GameRenderer } from './renderer';
import type { Particle, PhotoMemory, Player } from './types';
import { createWorldProps, getZoneAt, isBlocked, WORLD_HEIGHT, WORLD_WIDTH } from './world';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

const progressCountEl = document.getElementById('progress-count')!;
const zoneBannerEl = document.getElementById('zone-banner')!;
const interactPromptEl = document.getElementById('interact-prompt')!;
const albumBtn = document.getElementById('album-btn') as HTMLButtonElement;
const photoUploadInput = document.getElementById('photo-upload') as HTMLInputElement;
const musicToggleBtn = document.getElementById('music-toggle') as HTMLButtonElement;
const volumeSlider = document.getElementById('volume-slider') as HTMLInputElement;
const joystickZone = document.getElementById('joystick-zone')!;
const joystickKnob = document.getElementById('joystick-knob')!;
const mobileInteractBtn = document.getElementById('mobile-interact-btn') as HTMLButtonElement;

// Photo viewer modal elements
const photoModal = document.getElementById('photo-modal')!;
const closePhotoBtn = document.getElementById('close-photo') as HTMLButtonElement;
const modalImg = document.getElementById('modal-img') as HTMLImageElement;
const modalVideo = document.getElementById('modal-video') as HTMLVideoElement;
const modalZone = document.getElementById('modal-zone')!;
const modalDate = document.getElementById('modal-date')!;
const modalTitle = document.getElementById('modal-title')!;
const modalCaption = document.getElementById('modal-caption')!;
const modalIndex = document.getElementById('modal-index')!;
const prevPhotoBtn = document.getElementById('prev-photo') as HTMLButtonElement;
const nextPhotoBtn = document.getElementById('next-photo') as HTMLButtonElement;

// Album modal elements
const albumModal = document.getElementById('album-modal')!;
const closeAlbumBtn = document.getElementById('close-album') as HTMLButtonElement;
const albumSubtitle = document.getElementById('album-subtitle')!;
const albumGrid = document.getElementById('album-grid')!;

const props = createWorldProps();
const memories: PhotoMemory[] = createInitialMemories();
const renderer = new GameRenderer();

const player: Player = {
  x: 420,
  y: 980,
  vx: 0,
  vy: 0,
  speed: 235,
  radius: 13,
  facing: 'down',
  walkTime: 0,
  targetPoint: null,
};

let viewW = window.innerWidth;
let viewH = window.innerHeight;
let camX = Math.max(0, player.x - viewW / 2);
let camY = Math.max(0, player.y - viewH / 2);

const keys = new Set<string>();
let currentZoneId = getZoneAt(player.x, player.y).id;
let bannerTimeout: number | null = null;
let activePhotoId: string | null = null;
let customPhotoCount = 0;

// Background Music
const bgAudio = new Audio(`${import.meta.env.BASE_URL}music/bgm.mp3`);
bgAudio.loop = true;
bgAudio.preload = 'auto';

const savedVol = Number(localStorage.getItem('memory-lane-volume'));
const initialVol = Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1 ? savedVol : 0.4;
bgAudio.volume = initialVol;
volumeSlider.value = String(initialVol);

let musicMuted = initialVol === 0;
let musicPausedForVideo = false;

function syncMusicUI(): void {
  const isSilent = musicMuted || bgAudio.volume === 0;
  musicToggleBtn.textContent = isSilent ? '🔇' : '♪';
  musicToggleBtn.classList.toggle('muted', isSilent);
}

function tryStartMusic(): void {
  if (musicMuted || musicPausedForVideo || !bgAudio.paused) return;
  bgAudio.play().catch(() => {});
}

syncMusicUI();

window.addEventListener('pointerdown', tryStartMusic, { passive: true });
window.addEventListener('keydown', tryStartMusic, { passive: true });

musicToggleBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  musicMuted = !musicMuted;
  if (musicMuted) {
    bgAudio.pause();
  } else {
    if (bgAudio.volume === 0) {
      bgAudio.volume = 0.4;
      volumeSlider.value = '0.4';
      localStorage.setItem('memory-lane-volume', '0.4');
    }
    bgAudio.play().catch(() => {});
  }
  syncMusicUI();
});

volumeSlider.addEventListener('input', () => {
  const vol = Number(volumeSlider.value);
  bgAudio.volume = vol;
  localStorage.setItem('memory-lane-volume', String(vol));
  musicMuted = vol === 0;
  if (musicMuted) {
    bgAudio.pause();
  } else if (!musicPausedForVideo) {
    bgAudio.play().catch(() => {});
  }
  syncMusicUI();
});

// Virtual joystick state
let joyPointerId: number | null = null;
let joyX = 0;
let joyY = 0;
const JOY_MAX_DIST = 34;

// Ambient fireflies / petals
const particles: Particle[] = Array.from({ length: 45 }, (_, i) => ({
  x: ((i * 257) % (WORLD_WIDTH - 80)) + 40,
  y: ((i * 193) % (WORLD_HEIGHT - 80)) + 40,
  vx: ((i % 5) - 2) * 8,
  vy: -6 - (i % 4) * 3,
  size: 1.5 + (i % 3) * 0.8,
  alpha: 0.35 + (i % 4) * 0.15,
  life: (i * 0.4) % 6,
  maxLife: 6,
  color: i % 3 === 0 ? '#ffe599' : '#d8f3dc',
}));

function resizeCanvas(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function showZoneBanner(name: string): void {
  zoneBannerEl.textContent = name;
  zoneBannerEl.classList.remove('hidden');
  if (bannerTimeout !== null) {
    window.clearTimeout(bannerTimeout);
  }
  bannerTimeout = window.setTimeout(() => {
    zoneBannerEl.classList.add('hidden');
  }, 2400);
}

function updateProgressHUD(): void {
  const found = memories.filter((m) => m.discovered).length;
  progressCountEl.textContent = `${found} / ${memories.length}`;
  albumSubtitle.textContent =
    found === memories.length
      ? 'You discovered every memory on the map!'
      : `Discovered ${found} of ${memories.length} memories. Keep exploring!`;
}

function getNearestMemory(): PhotoMemory | null {
  let best: PhotoMemory | null = null;
  let bestDist = 72;
  for (const m of memories) {
    const d = Math.hypot(m.x - player.x, m.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      best = m;
    }
  }
  return best;
}

function openPhotoModal(memory: PhotoMemory): void {
  resetJoystick();
  if (!memory.discovered) {
    memory.discovered = true;
    updateProgressHUD();
  }
  activePhotoId = memory.id;
  if (memory.mediaType === 'video') {
    if (!bgAudio.paused) {
      musicPausedForVideo = true;
      bgAudio.pause();
    }
    modalImg.classList.add('hidden');
    modalVideo.classList.remove('hidden');
    modalVideo.src = memory.imageUrl;
    modalVideo.play().catch(() => {});
  } else {
    if (musicPausedForVideo) {
      musicPausedForVideo = false;
      tryStartMusic();
    }
    modalVideo.pause();
    modalVideo.classList.add('hidden');
    modalImg.classList.remove('hidden');
    modalImg.src = memory.imageUrl;
  }
  modalZone.textContent = memory.zoneName;
  modalDate.textContent = memory.date;
  modalTitle.textContent = memory.title;
  modalCaption.textContent = memory.caption;

  const discoveredList = memories.filter((m) => m.discovered);
  const idx = discoveredList.findIndex((m) => m.id === memory.id);
  modalIndex.textContent = `${idx + 1} of ${discoveredList.length} unlocked`;
  prevPhotoBtn.disabled = idx <= 0;
  nextPhotoBtn.disabled = idx >= discoveredList.length - 1;

  albumModal.classList.add('hidden');
  photoModal.classList.remove('hidden');
}

function closeModals(): void {
  modalVideo.pause();
  if (musicPausedForVideo) {
    musicPausedForVideo = false;
    tryStartMusic();
  }
  photoModal.classList.add('hidden');
  albumModal.classList.add('hidden');
  activePhotoId = null;
}

function renderAlbumGrid(): void {
  albumGrid.innerHTML = '';
  for (const memory of memories) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `album-item${memory.discovered ? '' : ' locked'}`;

    if (memory.discovered) {
      if (memory.mediaType === 'video') {
        const videoBadge = document.createElement('div');
        videoBadge.className = 'album-locked-box';
        videoBadge.textContent = '▶ Video Memory';
        btn.appendChild(videoBadge);
      } else {
        const img = document.createElement('img');
        img.className = 'album-thumb';
        img.src = memory.imageUrl;
        img.alt = memory.title;
        btn.appendChild(img);
      }
      btn.addEventListener('click', () => openPhotoModal(memory));
    } else {
      const lockedBox = document.createElement('div');
      lockedBox.className = 'album-locked-box';
      lockedBox.textContent = 'Undiscovered';
      btn.appendChild(lockedBox);
    }

    const body = document.createElement('div');
    body.className = 'album-item-body';
    const title = document.createElement('div');
    title.className = 'album-item-title';
    title.textContent = memory.discovered ? memory.title : '???';
    const zone = document.createElement('div');
    zone.className = 'album-item-zone';
    zone.textContent = memory.zoneName;
    body.append(title, zone);
    btn.appendChild(body);
    albumGrid.appendChild(btn);
  }
}

function openAlbumModal(): void {
  renderAlbumGrid();
  photoModal.classList.add('hidden');
  albumModal.classList.remove('hidden');
}

function addUserPhotos(files: FileList | null): void {
  if (!files || files.length === 0) return;

  for (const file of Array.from(files)) {
    if (!file.type.startsWith('image/')) continue;
    const url = URL.createObjectURL(file);
    const spot = pickSpotForCustomPhoto(customPhotoCount, WORLD_WIDTH, WORLD_HEIGHT);
    const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    memories.push({
      id: `custom-${Date.now()}-${customPhotoCount}`,
      title: cleanName || `Our Photo #${customPhotoCount + 1}`,
      caption: 'Added from your collection — walk up to its easel to view it anytime.',
      date: new Date(file.lastModified || Date.now()).toLocaleDateString(),
      zoneId: spot.zoneId,
      zoneName: spot.zoneName,
      x: spot.x,
      y: spot.y,
      imageUrl: url,
      discovered: false,
    });
    customPhotoCount++;
  }

  updateProgressHUD();
  showZoneBanner(`Added ${files.length} photo${files.length > 1 ? 's' : ''} to the map!`);
}

const NOTES_STORAGE_KEY = 'memory-lane-notes-v1';

interface SavedNote {
  title: string;
  caption: string;
}

function loadSavedNotes(): Record<string, SavedNote> {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, SavedNote>) : {};
  } catch {
    return {};
  }
}

function applySavedNotes(list: PhotoMemory[]): void {
  const saved = loadSavedNotes();
  for (const m of list) {
    const entry = saved[m.imageUrl] ?? saved[m.id];
    if (entry) {
      if (entry.title) m.title = entry.title;
      if (entry.caption) m.caption = entry.caption;
    }
  }
}

// Event Listeners
window.addEventListener('resize', resizeCanvas);

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (key === 'tab') {
    e.preventDefault();
    if (albumModal.classList.contains('hidden')) {
      openAlbumModal();
    } else {
      closeModals();
    }
    return;
  }

  if (key === 'escape') {
    closeModals();
    return;
  }

  const modalOpen =
    !photoModal.classList.contains('hidden') || !albumModal.classList.contains('hidden');

  if (!modalOpen && (key === 'e' || key === ' ')) {
    const nearest = getNearestMemory();
    if (nearest) {
      e.preventDefault();
      openPhotoModal(nearest);
    }
    return;
  }

  keys.add(key);
  if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
    player.targetPoint = null;
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.key.toLowerCase());
});

canvas.addEventListener('pointerdown', (e) => {
  if (!photoModal.classList.contains('hidden') || !albumModal.classList.contains('hidden')) return;
  const rect = canvas.getBoundingClientRect();
  const worldX = e.clientX - rect.left + camX;
  const worldY = e.clientY - rect.top + camY;

  // Clicking directly on a nearby easel opens it
  for (const m of memories) {
    if (Math.hypot(m.x - worldX, m.y - 18 - worldY) < 34 && Math.hypot(m.x - player.x, m.y - player.y) < 120) {
      openPhotoModal(m);
      return;
    }
  }

  player.targetPoint = {
    x: Math.max(32, Math.min(WORLD_WIDTH - 32, worldX)),
    y: Math.max(32, Math.min(WORLD_HEIGHT - 32, worldY)),
  };
});

// Drag and drop photos anywhere on the page
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  addUserPhotos(e.dataTransfer?.files ?? null);
});

photoUploadInput.addEventListener('change', () => {
  addUserPhotos(photoUploadInput.files);
  photoUploadInput.value = '';
});

albumBtn.addEventListener('click', openAlbumModal);
closePhotoBtn.addEventListener('click', closeModals);
closeAlbumBtn.addEventListener('click', closeModals);
photoModal.querySelector('.modal-backdrop')?.addEventListener('click', closeModals);
albumModal.querySelector('.modal-backdrop')?.addEventListener('click', closeModals);

prevPhotoBtn.addEventListener('click', () => {
  const discovered = memories.filter((m) => m.discovered);
  const idx = discovered.findIndex((m) => m.id === activePhotoId);
  if (idx > 0) openPhotoModal(discovered[idx - 1]);
});

nextPhotoBtn.addEventListener('click', () => {
  const discovered = memories.filter((m) => m.discovered);
  const idx = discovered.findIndex((m) => m.id === activePhotoId);
  if (idx >= 0 && idx < discovered.length - 1) openPhotoModal(discovered[idx + 1]);
});

// Mobile virtual joystick handlers
function updateJoystickFromEvent(e: PointerEvent): void {
  const rect = joystickZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = e.clientX - cx;
  let dy = e.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > JOY_MAX_DIST) {
    dx = (dx / dist) * JOY_MAX_DIST;
    dy = (dy / dist) * JOY_MAX_DIST;
  }
  joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  const deadzone = 6;
  if (dist < deadzone) {
    joyX = 0;
    joyY = 0;
  } else {
    joyX = dx / JOY_MAX_DIST;
    joyY = dy / JOY_MAX_DIST;
  }
}

function resetJoystick(): void {
  joyPointerId = null;
  joyX = 0;
  joyY = 0;
  joystickKnob.style.transform = 'translate(0px, 0px)';
}

joystickZone.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  joyPointerId = e.pointerId;
  joystickZone.setPointerCapture(e.pointerId);
  player.targetPoint = null;
  updateJoystickFromEvent(e);
});

joystickZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joyPointerId) return;
  e.preventDefault();
  updateJoystickFromEvent(e);
});

joystickZone.addEventListener('pointerup', (e) => {
  if (e.pointerId === joyPointerId) resetJoystick();
});

joystickZone.addEventListener('pointercancel', (e) => {
  if (e.pointerId === joyPointerId) resetJoystick();
});

mobileInteractBtn.addEventListener('click', () => {
  const nearest = getNearestMemory();
  if (nearest) openPhotoModal(nearest);
});

// Swipe left/right on photo card for mobile navigation
let swipeStartX: number | null = null;
const photoCard = photoModal.querySelector('.photo-card')!;
photoCard.addEventListener('pointerdown', (e) => {
  swipeStartX = (e as PointerEvent).clientX;
});
photoCard.addEventListener('pointerup', (e) => {
  if (swipeStartX === null) return;
  const diff = (e as PointerEvent).clientX - swipeStartX;
  swipeStartX = null;
  if (Math.abs(diff) < 48) return;
  const discovered = memories.filter((m) => m.discovered);
  const idx = discovered.findIndex((m) => m.id === activePhotoId);
  if (diff < 0 && idx >= 0 && idx < discovered.length - 1) {
    openPhotoModal(discovered[idx + 1]);
  } else if (diff > 0 && idx > 0) {
    openPhotoModal(discovered[idx - 1]);
  }
});

// Main Update + Render Loop
function update(dt: number): void {
  const modalOpen =
    !photoModal.classList.contains('hidden') || !albumModal.classList.contains('hidden');

  let dx = 0;
  let dy = 0;

  if (!modalOpen) {
    if (keys.has('w') || keys.has('arrowup')) dy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) dy += 1;
    if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
    if (keys.has('d') || keys.has('arrowright')) dx += 1;

    if (dx === 0 && dy === 0 && (joyX !== 0 || joyY !== 0)) {
      dx = joyX;
      dy = joyY;
    }

    if (dx === 0 && dy === 0 && player.targetPoint) {
      const tx = player.targetPoint.x - player.x;
      const ty = player.targetPoint.y - player.y;
      const dist = Math.hypot(tx, ty);
      if (dist < 10) {
        player.targetPoint = null;
      } else {
        dx = tx / dist;
        dy = ty / dist;
      }
    }
  }

  const len = Math.hypot(dx, dy);
  if (len > 0) {
    dx /= len;
    dy /= len;
    player.vx = dx * player.speed;
    player.vy = dy * player.speed;
    player.walkTime += dt;

    if (Math.abs(dx) > Math.abs(dy)) {
      player.facing = dx < 0 ? 'left' : 'right';
    } else {
      player.facing = dy < 0 ? 'up' : 'down';
    }

    const nextX = player.x + player.vx * dt;
    if (!isBlocked(nextX, player.y, player.radius, props)) {
      player.x = nextX;
    }
    const nextY = player.y + player.vy * dt;
    if (!isBlocked(player.x, nextY, player.radius, props)) {
      player.y = nextY;
    }
  } else {
    player.vx = 0;
    player.vy = 0;
  }

  // Zone check
  const zone = getZoneAt(player.x, player.y);
  if (zone.id !== currentZoneId) {
    currentZoneId = zone.id;
    showZoneBanner(zone.name);
  }

  // Camera follow
  const targetCamX = Math.max(0, Math.min(WORLD_WIDTH - viewW, player.x - viewW / 2));
  const targetCamY = Math.max(0, Math.min(WORLD_HEIGHT - viewH, player.y - viewH / 2));
  const smooth = 1 - Math.exp(-8 * dt);
  camX += (targetCamX - camX) * smooth;
  camY += (targetCamY - camY) * smooth;

  // Particles
  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life += dt;
    if (p.life >= p.maxLife) {
      p.life = 0;
      p.y = ((p.y + 400) % (WORLD_HEIGHT - 80)) + 40;
    }
  }

  const nearest = getNearestMemory();
  if (nearest && !modalOpen) {
    interactPromptEl.classList.remove('hidden');
    mobileInteractBtn.classList.remove('hidden');
  } else {
    interactPromptEl.classList.add('hidden');
    mobileInteractBtn.classList.add('hidden');
  }
}

resizeCanvas();
updateProgressHUD();
showZoneBanner(getZoneAt(player.x, player.y).name);

loadManifestMemories(WORLD_WIDTH, WORLD_HEIGHT).then((loaded) => {
  applySavedNotes(loaded);
  memories.splice(0, memories.length, ...loaded);
  updateProgressHUD();
});

let lastTime = performance.now();
function loop(now: number): void {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  update(dt);
  renderer.render(
    ctx,
    viewW,
    viewH,
    camX,
    camY,
    now / 1000,
    player,
    props,
    memories,
    getNearestMemory(),
    particles
  );
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
