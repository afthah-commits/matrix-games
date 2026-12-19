const KERALA_PREFIXES = ['KRL', 'CHY', 'PKD', 'KCH', 'TVM', 'KZD', 'TCR', 'ALP', 'MNR'];
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Returns true if the room code identifies a local in-memory offline room (`LOCAL-XXXX`).
 */
export function isLocalRoomCode(raw: string | null | undefined): boolean {
  if (!raw) return false;
  return raw.trim().toUpperCase().startsWith('LOCAL-');
}

/**
 * Generates a local offline room code (`LOCAL-XXXX`) for Solo vs Bots & offline play.
 */
export function generateLocalRoomCode(): string {
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return `LOCAL-${suffix}`;
}

/**
 * Generates a memorable 5-character Kerala-themed room code (e.g. KRL88, CHY42).
 */
export function generateRoomCode(): string {
  const usePrefix = Math.random() < 0.7;
  if (usePrefix) {
    const prefix = KERALA_PREFIXES[Math.floor(Math.random() * KERALA_PREFIXES.length)];
    const d1 = CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    const d2 = CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    return `${prefix}${d1}${d2}`;
  }

  let code = '';
  for (let i = 0; i < 5; i += 1) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

const ONLINE_ROOM_CODE_REGEX = /^[A-Z0-9]{4,8}$/;

export function isValidOnlineRoomCode(raw: string | null | undefined): boolean {
  if (!raw) return false;
  return ONLINE_ROOM_CODE_REGEX.test(raw.trim().toUpperCase());
}

export function normalizeRoomCode(raw: string): string {
  const trimmed = raw.toUpperCase().trim();
  if (trimmed.startsWith('LOCAL-')) {
    const suffix = trimmed.slice(6).replace(/[^A-Z0-9]/g, '').slice(0, 6);
    return `LOCAL-${suffix}`;
  }
  return trimmed.replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function buildInviteUrl(roomCode: string): string {
  const url = new URL(window.location.href);
  url.pathname = `/room/${roomCode}`;
  url.search = '';
  url.hash = '';
  return url.toString();
}
