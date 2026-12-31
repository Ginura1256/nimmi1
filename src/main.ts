import './style.css';
import { startCelebration, updateCelebration, type Celebration } from './celebration';
import { joinHands, updateCompanion } from './companion';
import { Fireworks } from './fireworks';
import { LETTER } from './letter';
import { createNpcs, NPC_RADIUS, NPC_TALK_DIST, talkToNpc, updateNpc, type Npc } from './npcs';
import { createInitialMemories, loadManifestMemories, pickSpotForCustomPhoto } from './photos';
import { clearProgress, loadProgress, photoKey, storeProgress } from './progress';
import { GameRenderer } from './renderer';
import type { Boy, Particle, PhotoMemory, Player } from './types';
import { createWorldProps, getZoneAt, isBlocked, WORLD_HEIGHT, WORLD_WIDTH } from './world';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

const progressCountEl = document.getElementById('progress-count')!;
const zoneBannerEl = document.getElementById('zone-banner')!;
const interactPromptEl = document.getElementById('interact-prompt')!;
const interactActionEl = document.getElementById('interact-action')!;
const newYearMessageEl = document.getElementById('new-year-message')!;
const objectiveEl = document.getElementById('objective')!;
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

// Letter modal elements
const letterModal = document.getElementById('letter-modal')!;
const closeLetterBtn = document.getElementById('close-letter') as HTMLButtonElement;
document.getElementById('letter-greeting')!.textContent = LETTER.greeting;
document.getElementById('letter-signature')!.textContent = LETTER.signature;
document.getElementById('letter-body')!.append(
  ...LETTER.body
    .trim()
    .split(/\n\s*\n/)
    .map((text) => {
      const p = document.createElement('p');
      p.textContent = text;
      return p;
    })
);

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

// The boy sits crying in the middle of the map
const boy: Boy = { x: 1230, y: 830, radius: 13, state: 'crying', giveProgress: 0 };
const npcs = createNpcs();
const BOY_TALK_DIST = 64;
let celebration: Celebration | null = null;
let letterWasRead = false;
// From the first dance on, Ginura walks with her hand in hand
let together = false;
const fireworks = new Fireworks();
const LETTER_GIVE_SECONDS = 1.3;
let memoriesLoaded = false;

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

function showZoneBanner(name: string, durationMs = 2400): void {
  zoneBannerEl.textContent = name;
  zoneBannerEl.classList.remove('hidden');
  if (bannerTimeout !== null) {
    window.clearTimeout(bannerTimeout);
  }
  bannerTimeout = window.setTimeout(() => {
    zoneBannerEl.classList.add('hidden');
  }, durationMs);
}

function updateProgressHUD(): void {
  const found = memories.filter((m) => m.discovered).length;
  progressCountEl.textContent = `${found} / ${memories.length}`;
  albumSubtitle.textContent =
    found === memories.length
      ? 'You discovered every memory on the map!'
      : `Discovered ${found} of ${memories.length} memories. Keep exploring!`;

  if (boy.state === 'crying') {
    objectiveEl.textContent = `Ginura is crying in the middle of the map. Read every memory to cheer him up (${found} / ${memories.length})`;
  } else if (boy.state === 'done') {
    objectiveEl.textContent = together
      ? 'Together ♥ Click Ginura to read his letter again'
      : 'You received Ginura\'s special letter ♥';
  } else {
    objectiveEl.textContent = 'Ginura is smiling! Go to him in the middle of the map ♥';
  }
}

function isModalOpen(): boolean {
  return [photoModal, albumModal, letterModal].some((m) => !m.classList.contains('hidden'));
}

function isNearBoy(): boolean {
  return Math.hypot(boy.x - player.x, boy.y - player.y) < BOY_TALK_DIST;
}

/** The closest NPC in reach, unless a memory is even closer. */
function getNpcInReach(): Npc | null {
  let best: Npc | null = null;
  let bestDist = NPC_TALK_DIST;
  for (const npc of npcs) {
    const d = Math.hypot(npc.x - player.x, npc.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      best = npc;
    }
  }
  const memory = best && getNearestMemory();
  if (memory && Math.hypot(memory.x - player.x, memory.y - player.y) < bestDist) return null;
  return best;
}

function checkObjective(): void {
  if (boy.state !== 'crying' || !memoriesLoaded || !memories.every((m) => m.discovered)) return;
  boy.state = 'waiting';
  updateProgressHUD();
  saveProgress();
  showZoneBanner('Ginura stopped crying. He is waiting for you ♥', 5000);
}

function endCelebration(): void {
  if (celebration) {
    // The dance may have carried her into a tree or the forest edge: step back out
    if (isBlocked(player.x, player.y, player.radius, props)) {
      player.x = celebration.startX;
      player.y = celebration.startY;
    }
    joinHands(player, boy);
  }
  celebration = null;
  player.pose = null;
  boy.pose = null;
}

// Kept between saves, so photos missing from one visit are not forgotten
const readPhotos = new Set<string>();
let savingEnabled = true;

function saveProgress(): void {
  if (!memoriesLoaded || !savingEnabled) return;
  for (const m of memories) {
    const key = m.discovered ? photoKey(m) : null;
    if (key) readPhotos.add(key);
  }
  storeProgress({
    read: [...readPhotos],
    stage: together ? 'together' : boy.state === 'crying' ? 'crying' : 'waiting',
    x: Math.round(player.x),
    y: Math.round(player.y),
  });
}

function restoreProgress(): void {
  const saved = loadProgress();
  if (!saved) return;

  for (const key of saved.read) readPhotos.add(key);
  for (const m of memories) {
    const key = photoKey(m);
    if (key && readPhotos.has(key)) m.discovered = true;
  }

  // Set first: once they are together she may stand right next to him
  together = saved.stage === 'together';
  if (Number.isFinite(saved.x) && Number.isFinite(saved.y) && !isPlayerBlocked(saved.x, saved.y)) {
    player.x = saved.x;
    player.y = saved.y;
    camX = Math.max(0, Math.min(WORLD_WIDTH - viewW, player.x - viewW / 2));
    camY = Math.max(0, Math.min(WORLD_HEIGHT - viewH, player.y - viewH / 2));
  }

  if (saved.stage === 'waiting') {
    boy.state = 'waiting';
  } else if (together) {
    boy.state = 'done';
    boy.x = player.x + 26;
    boy.y = player.y;
    joinHands(player, boy);
    fireworks.start();
  }

  updateProgressHUD();
  if (readPhotos.size > 0) showZoneBanner('Welcome back ♥', 3000);
  // Covers a refresh while the very last photo was still open
  checkObjective();
}

function startOver(): void {
  if (!window.confirm('Start over from the beginning? All progress will be cleared.')) return;
  savingEnabled = false;
  clearProgress();
  window.location.reload();
}

function openLetter(): void {
  closeModals();
  endCelebration();
  letterWasRead = true;
  resetJoystick();
  letterModal.classList.remove('hidden');
}

function interactWithBoy(): void {
  if (boy.state === 'crying') {
    const left = memories.filter((m) => !m.discovered).length;
    showZoneBanner(`Ginura is crying… ${left} ${left === 1 ? 'memory' : 'memories'} left to read`);
  } else if (boy.state === 'done') {
    openLetter();
  }
}

/** Interact with whatever is in reach. Returns false when nothing is. */
function interact(): boolean {
  if (!together && isNearBoy()) {
    interactWithBoy();
    return true;
  }
  const npc = getNpcInReach();
  if (npc) {
    talkToNpc(npc, player, boy.state !== 'crying');
    return true;
  }
  const nearest = getNearestMemory();
  if (!nearest) return false;
  openPhotoModal(nearest);
  return true;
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
    saveProgress();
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
  letterModal.classList.add('hidden');
  activePhotoId = null;
  checkObjective();
  if (letterWasRead) {
    letterWasRead = false;
    celebration = startCelebration(player, boy);
    fireworks.start();
    together = true;
    saveProgress();
    player.handSide = 0;
    boy.handSide = 0;
    boy.moving = false;
    boy.facing = 'down';
    updateProgressHUD();
    showZoneBanner('Together ♥ Move to walk hand in hand', 4000);
  }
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
  letterModal.classList.add('hidden');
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

  if (!isModalOpen() && (key === 'e' || key === ' ')) {
    if (interact()) e.preventDefault();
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
  if (isModalOpen()) return;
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

  // Clicking a photo stand further away walks up to it
  const stand = memories.find((m) => Math.hypot(m.x - worldX, m.y - 18 - worldY) < 34);
  if (stand) {
    const dx = player.x - stand.x;
    const dy = player.y - stand.y;
    const dist = Math.hypot(dx, dy);
    player.targetPoint = { x: stand.x + (dx / dist) * 40, y: stand.y + (dy / dist) * 40 };
    return;
  }

  // Clicking an NPC talks to them, or walks up to them
  for (const npc of npcs) {
    if (Math.hypot(npc.x - worldX, npc.y - 18 - worldY) > 28) continue;
    const dx = player.x - npc.x;
    const dy = player.y - npc.y;
    const dist = Math.hypot(dx, dy);
    if (dist < NPC_TALK_DIST) {
      talkToNpc(npc, player, boy.state !== 'crying');
    } else {
      player.targetPoint = { x: npc.x + (dx / dist) * 40, y: npc.y + (dy / dist) * 40 };
    }
    return;
  }

  // Clicking the boy talks to him, or walks to a spot just in front of him
  if (Math.hypot(boy.x - worldX, boy.y - 18 - worldY) < 34) {
    if (isNearBoy()) {
      interactWithBoy();
    } else {
      player.targetPoint = { x: boy.x + 8, y: boy.y + 46 };
    }
    return;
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
document.getElementById('restart-btn')!.addEventListener('click', startOver);

// Remember where she was standing; phones may only send the second of these
window.addEventListener('pagehide', saveProgress);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveProgress();
});
closePhotoBtn.addEventListener('click', closeModals);
closeAlbumBtn.addEventListener('click', closeModals);
closeLetterBtn.addEventListener('click', closeModals);
letterModal.querySelector('.modal-backdrop')?.addEventListener('click', closeModals);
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

mobileInteractBtn.addEventListener('click', interact);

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

const MEMORY_RADIUS = 12;

/**
 * True when moving `self` to (x, y) would push it into a photo stand, the boy, an NPC or
 * the player. Moving away is always allowed, so nobody gets trapped if a newly added
 * photo lands on top of them.
 */
function hitsSomeone(self: Player | Npc, radius: number, x: number, y: number): boolean {
  const hits = (other: { x: number; y: number }, otherRadius: number) => {
    if (other === self) return false;
    const next = Math.hypot(x - other.x, y - other.y);
    return next < radius + otherRadius && next < Math.hypot(self.x - other.x, self.y - other.y);
  };
  return (
    memories.some((m) => hits(m, MEMORY_RADIUS)) ||
    npcs.some((npc) => hits(npc, NPC_RADIUS)) ||
    (!together && hits(boy, boy.radius)) ||
    hits(player, player.radius)
  );
}

function isPlayerBlocked(x: number, y: number): boolean {
  return isBlocked(x, y, player.radius, props) || hitsSomeone(player, player.radius, x, y);
}

/** Room for him to walk there without passing through trees, photo stands or people. */
function isFreeForBoy(x: number, y: number): boolean {
  return (
    !isBlocked(x, y, 9, props) &&
    !memories.some((m) => Math.hypot(x - m.x, y - m.y) < MEMORY_RADIUS + 9) &&
    !npcs.some((npc) => Math.hypot(x - npc.x, y - npc.y) < NPC_RADIUS + 9)
  );
}

function isNpcBlocked(npc: Npc, x: number, y: number): boolean {
  return isBlocked(x, y, NPC_RADIUS, props) || hitsSomeone(npc, NPC_RADIUS, x, y);
}

// Click-to-walk: turn by these angles to get around whatever is in the way
const DETOUR_ANGLES = [0, 0.7, -0.7, 1.3, -1.3, 1.7, -1.7];
const GIVE_UP_SECONDS = 0.8;
let walkGoal: Player['targetPoint'] = null;
let walkBestDist = Infinity;
let walkStuckTime = 0;

/** Stops a click-to-walk that is no longer getting any closer to its goal. */
function giveUpIfStuck(dt: number): void {
  const goal = player.targetPoint;
  if (goal !== walkGoal) {
    walkGoal = goal;
    walkBestDist = Infinity;
    walkStuckTime = 0;
  }
  if (!goal) return;
  const dist = Math.hypot(goal.x - player.x, goal.y - player.y);
  if (dist < walkBestDist - 1) {
    walkBestDist = dist;
    walkStuckTime = 0;
  } else if ((walkStuckTime += dt) > GIVE_UP_SECONDS) {
    player.targetPoint = null;
  }
}

// Main Update + Render Loop
function update(dt: number): void {
  const modalOpen = isModalOpen();

  let dx = 0;
  let dy = 0;
  let followingClick = false;

  if (!modalOpen && boy.state !== 'giving') {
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
        followingClick = true;
      }
    }
  }

  const len = Math.hypot(dx, dy);
  if (len > 0) {
    if (celebration) endCelebration();
    dx /= len;
    dy /= len;
    if (followingClick) {
      const step = player.speed * dt;
      for (const angle of DETOUR_ANGLES) {
        const tx = dx * Math.cos(angle) - dy * Math.sin(angle);
        const ty = dx * Math.sin(angle) + dy * Math.cos(angle);
        if (isPlayerBlocked(player.x + tx * step, player.y + ty * step)) continue;
        dx = tx;
        dy = ty;
        break;
      }
    }
    player.vx = dx * player.speed;
    player.vy = dy * player.speed;
    player.walkTime += dt;

    if (Math.abs(dx) > Math.abs(dy)) {
      player.facing = dx < 0 ? 'left' : 'right';
    } else {
      player.facing = dy < 0 ? 'up' : 'down';
    }

    const nextX = player.x + player.vx * dt;
    if (!isPlayerBlocked(nextX, player.y)) {
      player.x = nextX;
    }
    const nextY = player.y + player.vy * dt;
    if (!isPlayerBlocked(player.x, nextY)) {
      player.y = nextY;
    }
  } else {
    player.vx = 0;
    player.vy = 0;
  }

  for (const npc of npcs) {
    updateNpc(npc, dt, player, (x, y) => isNpcBlocked(npc, x, y));
  }

  if (!modalOpen) giveUpIfStuck(dt);

  if (celebration) {
    if (!modalOpen) updateCelebration(celebration, dt, player, boy);
  } else if (together) {
    updateCompanion(boy, player, dt, isFreeForBoy);
  }

  // The boy hands over the letter as soon as she reaches him
  if (!modalOpen) {
    if (boy.state === 'waiting' && isNearBoy()) {
      boy.state = 'giving';
      player.targetPoint = null;
      player.facing = player.x > boy.x ? 'left' : 'right';
    } else if (boy.state === 'giving') {
      boy.giveProgress = Math.min(1, boy.giveProgress + dt / LETTER_GIVE_SECONDS);
      if (boy.giveProgress === 1) {
        boy.state = 'done';
        updateProgressHUD();
        openLetter();
      }
    }
  }

  // Zone check
  const zone = getZoneAt(player.x, player.y);
  if (zone.id !== currentZoneId) {
    currentZoneId = zone.id;
    showZoneBanner(zone.name);
  }

  // Camera follow (held steady between the two of them while they dance)
  const focus = celebration ?? player;
  const targetCamX = Math.max(0, Math.min(WORLD_WIDTH - viewW, focus.x - viewW / 2));
  const targetCamY = Math.max(0, Math.min(WORLD_HEIGHT - viewH, focus.y - viewH / 2));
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

  fireworks.update(dt, camX, camY, viewW, viewH);
  newYearMessageEl.classList.toggle('hidden', !celebration || isModalOpen());

  const nearBoy = !together && isNearBoy();
  const npcInReach = getNpcInReach();
  const canInteract = nearBoy
    ? boy.state === 'crying'
    : npcInReach !== null || getNearestMemory() !== null;
  if (canInteract && !celebration && !isModalOpen()) {
    const action = !nearBoy ? (npcInReach?.action ?? 'View photo') : 'Comfort Ginura';
    interactActionEl.textContent = action[0].toLowerCase() + action.slice(1);
    mobileInteractBtn.textContent = action;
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
  memoriesLoaded = true;
  updateProgressHUD();
  restoreProgress();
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
    boy,
    celebration,
    fireworks,
    npcs,
    props,
    memories,
    getNpcInReach() ? null : getNearestMemory(),
    particles
  );
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
