import { firestore, firebaseAuth } from "../config/firebase";

const sellersCollection = firestore.collection("sellers");

export type BootstrapSellerResult =
  | { ok: true; status: "already-seller" | "recovered-seller" | "first-seller" }
  | { ok: false; status: "client-locked" | "bootstrap-closed" };

export type SellerBootstrapState =
  | "already-seller"
  | "recoverable-seller"
  | "can-bootstrap"
  | "client-locked"
  | "bootstrap-closed";

const upsertSellerProfile = async (
  uid: string,
  email: string | null,
  createdBy?: string
) => {
  const now = new Date().toISOString();
  await sellersCollection.doc(uid).set(
    {
      email: email ?? "",
      ...(createdBy ? { createdBy } : {}),
      createdAt: now,
      updatedAt: now,
    },
    { merge: true }
  );
};

export const assignUserRole = async (params: {
  uid: string;
  email: string | null;
  role: "seller" | "client";
  assignedBy?: string;
}) => {
  const { uid, email, role, assignedBy } = params;
  await firebaseAuth.setCustomUserClaims(uid, { role });

  if (role === "seller") {
    await upsertSellerProfile(uid, email, assignedBy);
    return;
  }

  await sellersCollection.doc(uid).delete().catch(() => {});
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
  currentRole: "seller" | "client" | "unknown";
}) => {
  const { uid, email, currentRole } = params;

  if (currentRole === "seller") {
    await upsertSellerProfile(uid, email);
    return { ok: true, status: "already-seller" } satisfies BootstrapSellerResult;
  }

  if (currentRole === "client") {
    return { ok: false, status: "client-locked" } satisfies BootstrapSellerResult;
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
  currentRole: "seller" | "client" | "unknown";
}) => {
  const { uid, currentRole } = params;

  if (currentRole === "seller") {
    return "already-seller" satisfies SellerBootstrapState;
  }
  if (currentRole === "client") {
    return "client-locked" satisfies SellerBootstrapState;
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
