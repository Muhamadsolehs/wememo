import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, setDoc } from 'firebase/firestore';
import { getStorage, ref, uploadString, getDownloadURL } from 'firebase/storage';

// Isi dengan konfigurasi dari Firebase Console (Project Settings -> Your apps)
// atau melalui file .env dengan prefix VITE_FIREBASE_*
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

const isConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

let db = null;
let storage = null;

if (isConfigured) {
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  if (firebaseConfig.storageBucket) {
    storage = getStorage(app);
  }
}

export function isFirebaseReady() {
  return isConfigured && db !== null;
}

export async function fetchAllPageOverrides() {
  if (!isFirebaseReady()) return null;
  const snap = await getDocs(collection(db, 'bookPages'));
  const result = {};
  snap.forEach((d) => {
    const data = d.data();
    if (!data?.bookId || data.spreadIndex === undefined) return;
    if (!result[data.bookId]) result[data.bookId] = {};
    result[data.bookId][data.spreadIndex] = data;
  });
  return result;
}

export async function uploadPagePhoto(bookId, spreadIndex, slotKey, dataUrl) {
  if (!isFirebaseReady() || !storage) return dataUrl;
  const storageRef = ref(storage, `bookPages/${bookId}/${spreadIndex}/${slotKey}.jpg`);
  await uploadString(storageRef, dataUrl, 'data_url');
  return getDownloadURL(storageRef);
}

export async function savePageOverrideToCloud(bookId, spreadIndex, payload) {
  if (!isFirebaseReady()) return;
  const docId = `${bookId}_${spreadIndex}`;
  await setDoc(
    doc(db, 'bookPages', docId),
    {
      bookId,
      spreadIndex,
      ...payload,
      updatedAt: Date.now(),
    },
    { merge: true },
  );
}
