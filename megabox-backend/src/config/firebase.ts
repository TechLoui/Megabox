import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, initializeFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { env } from "./env";

const initApp = () => {
  if (!getApps().length) {
    initializeApp({
      credential: cert({
        projectId: env.firebase.projectId,
        clientEmail: env.firebase.clientEmail,
        privateKey: env.firebase.privateKey,
      }),
      storageBucket: env.firebase.storageBucket,
    });
  }

  return getApps()[0]!;
};

const firebaseApp = initApp();

export const firebaseAuth = getAuth(firebaseApp);
export const firestore = env.firestorePreferRest
  ? initializeFirestore(firebaseApp, { preferRest: true })
  : getFirestore(firebaseApp);
export const storage = getStorage(firebaseApp).bucket();
