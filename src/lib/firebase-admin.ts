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
let bucketName: string | undefined;

/**
 * Storage bucket: the configured one, otherwise auto-detected (new projects use
 * <project>.firebasestorage.app, older ones <project>.appspot.com).
 */
export async function bucket() {
  const storage = getStorage(getApp());
  if (env.firebase.storageBucket) return storage.bucket(env.firebase.storageBucket);
  if (!bucketName) {
    const pid = env.firebase.projectId;
    for (const name of [`${pid}.firebasestorage.app`, `${pid}.appspot.com`]) {
      const [exists] = await storage.bucket(name).exists().catch(() => [false] as [boolean]);
      if (exists) {
        bucketName = name;
        break;
      }
    }
    if (!bucketName) throw new Error('Firebase Storage bucket not found – enable Storage in the Firebase console or set FIREBASE_STORAGE_BUCKET.');
  }
  return storage.bucket(bucketName);
}
