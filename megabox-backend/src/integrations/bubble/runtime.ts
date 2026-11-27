import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, initializeFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { BubbleContext, BubbleError, BubblePrincipal } from "./contracts";
import { BubbleSettings, ProviderConfig, providerConfigured } from "./security";

export function assertRuntimeBinding(db: any, auth: any, bucket: any, expected: ProviderConfig): void {
  if (db.projectId !== expected.projectId || bucket.name !== expected.bucket || (auth.app?.options?.projectId && auth.app.options.projectId !== expected.projectId)) throw new BubbleError("integration_not_configured", "O SDK não corresponde ao ambiente autorizado.", 503);
}

export function runtimeContext(principal: BubblePrincipal, settings: BubbleSettings): BubbleContext {
  if (!providerConfigured(settings, principal.environment)) throw new BubbleError("integration_not_configured", "O ambiente da integração ainda não foi configurado.", 503);
  // The shared service may not route either integration into a local emulator.
  if (["FIRESTORE_EMULATOR_HOST", "FIREBASE_AUTH_EMULATOR_HOST", "FIREBASE_STORAGE_EMULATOR_HOST"].some(name => process.env[name])) throw new BubbleError("integration_not_configured", "O modo de emulação não está habilitado neste serviço.", 503);
  let db: any, auth: any, bucket: any;
  if (principal.environment === "production") {
    const existing = require("../../config/firebase"); db = existing.firestore; auth = existing.firebaseAuth; bucket = existing.storage;
  } else {
    const config = settings.providers.test, name = "megabox-bubble-test";
    let app = getApps().find(value => value.name === name);
    if (app && (app.options.projectId !== config.projectId || app.options.storageBucket !== config.bucket)) throw new BubbleError("integration_not_configured", "O ambiente de teste precisa ser reiniciado com a configuração correta.", 503);
    if (!app) { app = initializeApp({ projectId: config.projectId, storageBucket: config.bucket, credential: cert({ projectId: config.projectId, clientEmail: config.clientEmail, privateKey: config.privateKey }) }, name); db = initializeFirestore(app, { preferRest: true }); }
    else db = getFirestore(app);
    auth = getAuth(app); bucket = getStorage(app).bucket();
  }
  assertRuntimeBinding(db, auth, bucket, settings.providers[principal.environment]);
  return { db, auth, bucket, principal, portalBaseUrl: principal.environment === "test" ? settings.testPortalBaseUrl : settings.portalBaseUrl, operationId: "", now: () => new Date().toISOString() };
}
