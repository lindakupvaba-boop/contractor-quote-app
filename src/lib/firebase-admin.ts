import 'server-only';
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { env } from './env';

let app: App | undefined;

function getApp(): App {
  if (app) return app;
  const existing = getApps()[0];
  if (existing) return (app = existing);
  const { projectId, clientEmail, privateKey, storageBucket } = env.firebase;
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error('Firebase is not configured (FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY).');
  }
  app = initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), storageBucket });
  return app;
}

export const adminAuth = () => getAuth(getApp());
let settingsApplied = false;
export const db = () => {
  const firestore = getFirestore(getApp());
  if (!settingsApplied) {
    settingsApplied = true;
    try {
      firestore.settings({ ignoreUndefinedProperties: true });
    } catch {
      /* settings already applied by a previous module instance */
    }
  }
  return firestore;
};
export const bucket = () => getStorage(getApp()).bucket();
