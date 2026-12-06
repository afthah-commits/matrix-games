const KERALA_PREFIXES = ['KRL', 'CHY', 'PKD', 'KCH', 'TVM', 'KZD', 'TCR', 'ALP', 'MNR'];
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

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

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
}

export function buildInviteUrl(roomCode: string): string {
  const url = new URL(window.location.href);
  url.pathname = `/room/${roomCode}`;
  url.search = '';
  url.hash = '';
  return url.toString();
}
