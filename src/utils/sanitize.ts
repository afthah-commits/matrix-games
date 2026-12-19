export const MAX_PLAYER_NAME_LENGTH = 20;
export const MAX_ROOM_TITLE_LENGTH = 48;
export const MAX_CUSTOM_ROOM_TITLE_LENGTH = 28;
export const MAX_CHAT_MESSAGE_LENGTH = 100;
export const MAX_BUG_NOTE_LENGTH = 140;

const MULTILINE_WHITESPACE_REGEX = /\s+/g;

function stripUnsafeChars(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    // Skip ASCII control characters (0..31, 127) and HTML angle brackets (<, >)
    if (code <= 31 || code === 127 || code === 60 || code === 62) {
      if (code === 9 || code === 10 || code === 13) {
        out += ' ';
      }
      continue;
    }
    out += raw[i];
  }
  return out;
}

/**
 * Sanitizes controlled text input as the user types without stripping a trailing
 * space, while removing control characters, HTML angle brackets, and enforcing max length.
 */
export function sanitizeInputLive(raw: string, maxLength = MAX_PLAYER_NAME_LENGTH): string {
  return stripUnsafeChars(raw).slice(0, maxLength);
}

/**
 * Sanitizes and caps a player display name (<= 20 chars) for storage and sync.
 */
export function sanitizePlayerName(raw: string | null | undefined, fallback = 'Guest'): string {
  const cleaned = sanitizeInputLive(String(raw ?? ''), MAX_PLAYER_NAME_LENGTH)
    .replace(MULTILINE_WHITESPACE_REGEX, ' ')
    .trim()
    .slice(0, MAX_PLAYER_NAME_LENGTH);
  return cleaned || fallback.slice(0, MAX_PLAYER_NAME_LENGTH);
}

/**
 * Sanitizes and caps a room title (<= 48 chars).
 */
export function sanitizeRoomTitle(
  raw: string | null | undefined,
  fallback = '',
  maxLength = MAX_ROOM_TITLE_LENGTH
): string {
  const cleaned = sanitizeInputLive(String(raw ?? ''), maxLength)
    .replace(MULTILINE_WHITESPACE_REGEX, ' ')
    .trim()
    .slice(0, maxLength);
  return cleaned || fallback.slice(0, maxLength);
}

/**
 * Sanitizes and caps a chat message (<= 100 chars).
 */
export function sanitizeChatText(raw: string | null | undefined): string {
  return sanitizeInputLive(String(raw ?? ''), MAX_CHAT_MESSAGE_LENGTH)
    .replace(MULTILINE_WHITESPACE_REGEX, ' ')
    .trim()
    .slice(0, MAX_CHAT_MESSAGE_LENGTH);
}
