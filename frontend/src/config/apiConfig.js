// ─── CENTRAL FRONTEND API CONFIG ─────────────────────────────────────────────
// All internal & external API endpoints used by the React frontend in one place.

export const API_CONFIG = {
  // Internal Backend REST API (proxied via Vite in dev, same-origin in production)
  backendApiBase: '/api',

  // External APIs
  jitsiBaseUrl: 'https://meet.jit.si',
  dicebearBaseUrl: 'https://api.dicebear.com/7.x/bottts/svg',
  githubRepoApi: 'https://api.github.com/repos/facebook/react',
  techQuoteApi: 'https://dummyjson.com/quotes/random',
};

export function getDiceBearAvatar(seed) {
  return `${API_CONFIG.dicebearBaseUrl}?seed=${encodeURIComponent(seed || 'Student')}`;
}

export function getJitsiRoomUrl(roomName) {
  return `${API_CONFIG.jitsiBaseUrl}/${roomName}`;
}

export default API_CONFIG;
