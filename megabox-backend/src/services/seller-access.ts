import { firestore, firebaseAuth } from "../config/firebase";

const sellersCollection = firestore.collection("sellers");
const adminsCollection = firestore.collection("admins");

export type UserRole = "admin" | "seller" | "client";

export type BootstrapSellerResult =
  | { ok: true; status: "already-seller" | "recovered-seller" | "first-seller" }
  | { ok: false; status: "client-locked" | "bootstrap-closed" };

export type SellerBootstrapState =
  | "already-seller"
  | "recoverable-seller"
  | "can-bootstrap"
  | "client-locked"
  | "bootstrap-closed";

export type BootstrapAdminResult =
  | { ok: true; status: "already-admin" | "recovered-admin" | "first-admin" }
  | { ok: false; status: "client-locked" | "bootstrap-closed" };

export type AdminBootstrapState =
  | "already-admin"
  | "recoverable-admin"
  | "can-bootstrap"
  | "client-locked"
  | "bootstrap-closed";

const upsertProfile = async (
  collection: FirebaseFirestore.CollectionReference,
  uid: string,
  email: string | null,
  createdBy?: string
) => {
  const now = new Date().toISOString();
  await collection.doc(uid).set(
    {
      email: email ?? "",
      ...(createdBy ? { createdBy } : {}),
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );
};

const upsertSellerProfile = async (uid: string, email: string | null, createdBy?: string) =>
  upsertProfile(sellersCollection, uid, email, createdBy);

const upsertAdminProfile = async (uid: string, email: string | null, createdBy?: string) =>
  upsertProfile(adminsCollection, uid, email, createdBy);

export const assignUserRole = async (params: {
  uid: string;
  email: string | null;
  role: UserRole;
  assignedBy?: string;
}) => {
  const { uid, email, role, assignedBy } = params;
  const current = await firebaseAuth.getUser(uid);
  const claims = current.customClaims ?? {};
  await firebaseAuth.setCustomUserClaims(uid, {
    ...claims,
    role,
  });

  if (role === "seller") {
    await upsertSellerProfile(uid, email, assignedBy);
    await adminsCollection.doc(uid).delete().catch(() => {});
    return;
  }

  if (role === "admin") {
    await upsertAdminProfile(uid, email, assignedBy);
    await sellersCollection.doc(uid).delete().catch(() => {});
    return;
  }

  await sellersCollection.doc(uid).delete().catch(() => {});
  await adminsCollection.doc(uid).delete().catch(() => {});
};

export const getSellerByIdentity = async (params: {
  uid?: string;
  email?: string;
}) => {
  const { uid, email } = params;
  if (uid) {
    return firebaseAuth.getUser(uid);
  }
  if (email) {
    return firebaseAuth.getUserByEmail(email);
  }
  throw new Error("uid or email is required");
};

export const bootstrapSeller = async (params: {
  uid: string;
  email: string | null;
  currentRole: "admin" | "seller" | "client" | "unknown";
}) => {
  const { uid, email, currentRole } = params;

  if (currentRole === "seller") {
    await upsertSellerProfile(uid, email);
    return { ok: true, status: "already-seller" } satisfies BootstrapSellerResult;
  }

  if (currentRole === "client") {
    return { ok: false, status: "client-locked" } satisfies BootstrapSellerResult;
  }

  if (currentRole === "admin") {
    return { ok: false, status: "bootstrap-closed" } satisfies BootstrapSellerResult;
  }

  // Recovery path: role claim missing but user is already a known seller.
  const sellerDoc = await sellersCollection.doc(uid).get();
  if (sellerDoc.exists) {
    await assignUserRole({ uid, email, role: "seller" });
    return { ok: true, status: "recovered-seller" } satisfies BootstrapSellerResult;
  }

  // First seller bootstrap (one-time).
  const anySeller = await sellersCollection.limit(1).get();
  if (!anySeller.empty) {
    return { ok: false, status: "bootstrap-closed" } satisfies BootstrapSellerResult;
  }

  await assignUserRole({ uid, email, role: "seller", assignedBy: uid });
  return { ok: true, status: "first-seller" } satisfies BootstrapSellerResult;
};

export const getSellerBootstrapState = async (params: {
  uid: string;
  currentRole: "admin" | "seller" | "client" | "unknown";
}) => {
  const { uid, currentRole } = params;

  if (currentRole === "seller") {
    return "already-seller" satisfies SellerBootstrapState;
  }
  if (currentRole === "client") {
    return "client-locked" satisfies SellerBootstrapState;
  }
  if (currentRole === "admin") {
    return "bootstrap-closed" satisfies SellerBootstrapState;
  }

  const sellerDoc = await sellersCollection.doc(uid).get();
  if (sellerDoc.exists) {
    return "recoverable-seller" satisfies SellerBootstrapState;
  }

  const anySeller = await sellersCollection.limit(1).get();
  if (anySeller.empty) {
    return "can-bootstrap" satisfies SellerBootstrapState;
  }

  return "bootstrap-closed" satisfies SellerBootstrapState;
};

export const bootstrapAdmin = async (params: {
  uid: string;
  email: string | null;
  currentRole: "admin" | "seller" | "client" | "unknown";
}) => {
  const { uid, email, currentRole } = params;

  if (currentRole === "admin") {
    await upsertAdminProfile(uid, email);
    return { ok: true, status: "already-admin" } satisfies BootstrapAdminResult;
  }

  if (currentRole === "client") {
    return { ok: false, status: "client-locked" } satisfies BootstrapAdminResult;
  }

  // Recovery path: role claim missing but user is already a known admin.
  const adminDoc = await adminsCollection.doc(uid).get();
  if (adminDoc.exists) {
    await assignUserRole({ uid, email, role: "admin" });
    return { ok: true, status: "recovered-admin" } satisfies BootstrapAdminResult;
  }

  // First admin bootstrap (one-time).
  const anyAdmin = await adminsCollection.limit(1).get();
  if (!anyAdmin.empty) {
    return { ok: false, status: "bootstrap-closed" } satisfies BootstrapAdminResult;
  }

  await assignUserRole({ uid, email, role: "admin", assignedBy: uid });
  return { ok: true, status: "first-admin" } satisfies BootstrapAdminResult;
};

export const getAdminBootstrapState = async (params: {
  uid: string;
  currentRole: "admin" | "seller" | "client" | "unknown";
}) => {
  const { uid, currentRole } = params;

  if (currentRole === "admin") {
    return "already-admin" satisfies AdminBootstrapState;
  }
  if (currentRole === "client") {
    return "client-locked" satisfies AdminBootstrapState;
  }

  const adminDoc = await adminsCollection.doc(uid).get();
  if (adminDoc.exists) {
    return "recoverable-admin" satisfies AdminBootstrapState;
  }

  const anyAdmin = await adminsCollection.limit(1).get();
  if (anyAdmin.empty) {
    return "can-bootstrap" satisfies AdminBootstrapState;
  }

  return "bootstrap-closed" satisfies AdminBootstrapState;
};

export const countAdmins = async () => {
  const snapshot = await adminsCollection.limit(1000).get();
  return snapshot.size;
};

export type SellerProfile = {
  uid: string;
  email: string;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
};

export const listSellers = async (params?: { limit?: number }): Promise<SellerProfile[]> => {
  const limitRaw = params?.limit ?? 200;
  const limit =
    Number.isFinite(limitRaw) ? Math.min(Math.max(Number(limitRaw), 1), 500) : 200;

  const snapshot = await sellersCollection.orderBy("createdAt", "desc").limit(limit).get();
  return snapshot.docs.map((doc) => {
    const data = doc.data() as any;
    return {
      uid: doc.id,
      email: String(data?.email ?? ""),
      createdAt: typeof data?.createdAt === "string" ? data.createdAt : undefined,
      updatedAt: typeof data?.updatedAt === "string" ? data.updatedAt : undefined,
      createdBy: typeof data?.createdBy === "string" ? data.createdBy : undefined,
    };
  });
};
