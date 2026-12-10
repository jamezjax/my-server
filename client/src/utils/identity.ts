import { RecentRoomEntry } from '../types/watchParty';

const USER_ID_KEY = 'arenasync_session_user_id';
const DISPLAY_NAME_KEY = 'arenasync_display_name';
const AVATAR_COLOR_KEY = 'arenasync_avatar_color';
const RECENT_ROOMS_KEY = 'arenasync_recent_rooms';

export const AVATAR_PALETTE = [
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#06b6d4',
  '#f97316',
  '#14b8a6',
];

export function getOrCreateUserId(): string {
  let id = sessionStorage.getItem(USER_ID_KEY);
  if (!id) {
    id = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `usr-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(USER_ID_KEY, id);
  }
  return id;
}

export function getSavedDisplayName(): string {
  return localStorage.getItem(DISPLAY_NAME_KEY) || '';
}

export function saveDisplayName(name: string): void {
  if (name.trim()) {
    localStorage.setItem(DISPLAY_NAME_KEY, name.trim());
  }
}

export function getSavedAvatarColor(): string {
  let color = localStorage.getItem(AVATAR_COLOR_KEY);
  if (!color) {
    color = AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)];
    localStorage.setItem(AVATAR_COLOR_KEY, color);
  }
  return color;
}

export function saveAvatarColor(color: string): void {
  localStorage.setItem(AVATAR_COLOR_KEY, color);
}

export function getRecentRooms(): RecentRoomEntry[] {
  try {
    const raw = localStorage.getItem(RECENT_ROOMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentRoom(entry: RecentRoomEntry): void {
  const existing = getRecentRooms().filter((r) => r.id !== entry.id);
  const updated = [entry, ...existing].slice(0, 6);
  localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(updated));
}

export function removeRecentRoom(roomId: string): void {
  const updated = getRecentRooms().filter((r) => r.id !== roomId);
  localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(updated));
}

export function extractRoomCode(input: string): string {
  const trimmed = (input || '').trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://') || trimmed.includes('/room/') || trimmed.includes('/join/')) {
      const normalized = trimmed.includes('://') ? trimmed : `https://example.com/${trimmed.replace(/^\/+/, '')}`;
      const url = new URL(normalized);
      const parts = url.pathname.split('/').filter(Boolean);
      const roomIdx = parts.findIndex((p) => p === 'room' || p === 'join');
      if (roomIdx !== -1 && parts[roomIdx + 1]) {
        return parts[roomIdx + 1].toUpperCase();
      }
      if (parts.length > 0) {
        return parts[parts.length - 1].toUpperCase();
      }
    }
  } catch {
    // Fallback to raw code
  }
  return trimmed.toUpperCase();
}

export function formatPlaybackTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00';
  const secs = Math.floor(totalSeconds);
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatMessageTimestamp(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function getInitials(name: string): string {
  const parts = (name || '?').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
