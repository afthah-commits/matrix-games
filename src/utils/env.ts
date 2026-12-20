export const PRODUCTION_HOSTNAME = 'matrix-games-one.vercel.app';

/**
 * Returns true on Vercel Preview deployments and local dev servers, while
 * returning false on the live production domain and in automated `--mode test` runs.
 */
export function isPreviewEnvironment(): boolean {
  if (import.meta.env.MODE === 'test') {
    return false;
  }
  if (typeof window === 'undefined') {
    return import.meta.env.MODE !== 'production';
  }
  return window.location.hostname !== PRODUCTION_HOSTNAME;
}
