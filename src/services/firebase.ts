import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer, setDoc } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Check connection to Firestore
export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await setDoc(doc(db, 'test', 'ping'), {
      timestamp: new Date().toISOString(),
      appName: 'عالم الباشا | ALBASHA WORLD',
      status: 'online'
    });
    const snapshot = await getDocFromServer(doc(db, 'test', 'ping'));
    return snapshot.exists();
  } catch (error) {
    console.warn('Firestore connection check note:', error);
    return false;
  }
}
