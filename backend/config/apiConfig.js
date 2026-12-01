import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '..', '.env') });

// ─── CENTRAL BACKEND API & CREDENTIALS CONFIG ────────────────────────────────
// All external API URLs and environment keys in one place.

export const API_CONFIG = {
  server: {
    port: parseInt(process.env.PORT || '5000', 10),
  },

  // 1. Firebase Cloud Firestore (keys loaded from backend/.env)
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || '',
    apiKey: process.env.FIREBASE_API_KEY || '',
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || '',
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || '',
    appId: process.env.FIREBASE_APP_ID || '',
    measurementId: process.env.FIREBASE_MEASUREMENT_ID || '',
  },

  // 2. Wandbox Code Execution API
  wandbox: {
    compileUrl: process.env.WANDBOX_COMPILE_URL || 'https://wandbox.org/api/compile.json',
    listUrl: process.env.WANDBOX_LIST_URL || 'https://wandbox.org/api/list.json',
  },

  // 3. DiceBear Avatars API
  dicebear: {
    baseUrl: 'https://api.dicebear.com/7.x/bottts/svg',
  },
};

export function getDiceBearAvatar(seed) {
  return `${API_CONFIG.dicebear.baseUrl}?seed=${encodeURIComponent(seed || 'Student')}`;
}

export default API_CONFIG;
