import type { PhotoMemory } from './types';

// Her progress, kept in the browser so a refresh or closed tab does not lose it.
const STORAGE_KEY = 'memory-lane-progress-v1';

/** crying: still reading · waiting: letter not read yet · together: letter has been read */
export type Stage = 'crying' | 'waiting' | 'together';

export interface Progress {
  /** Photos already read, by image address, so reordering the photo list is safe */
  read: string[];
  stage: Stage;
  x: number;
  y: number;
}

/** Photos added with the "+ Add Photos" button only exist until a refresh, so they are skipped. */
export function photoKey(memory: PhotoMemory): string | null {
  return /^(blob|data):/.test(memory.imageUrl) ? null : memory.imageUrl;
}

export function loadProgress(): Progress | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Progress> | null;
    if (!saved || !Array.isArray(saved.read)) return null;
    return {
      read: saved.read.filter((key) => typeof key === 'string'),
      stage: saved.stage === 'waiting' || saved.stage === 'together' ? saved.stage : 'crying',
      x: Number(saved.x),
      y: Number(saved.y),
    };
  } catch {
    return null;
  }
}

export function storeProgress(progress: Progress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Storage can be full or switched off; the game still works, it just will not remember
  }
}

export function clearProgress(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing was stored
  }
}
