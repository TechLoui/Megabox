import { Router } from "express";
import crypto from "crypto";
import { firestore, firebaseAuth } from "../config/firebase";
import { env } from "../config/env";
import { requireAuth, requireRole } from "../middleware/auth";
import { buildAbsoluteUrl, resolvePublicBaseUrls } from "../lib/public-base-url";

const router = Router();
const collection = firestore.collection("clients");
const legacyCollection = firestore.collection("partners");

const mapLegacyClient = (data: Record<string, any>) => ({
  responsavel: data.responsavel ?? data.name ?? "",
  razaoSocial: data.razaoSocial ?? data.company ?? "",
  cnpj: data.cnpj ?? "",
  endereco: data.endereco ?? data.city ?? "",
  telefone: data.telefone ?? data.phone ?? "",
  email: data.email ?? "",
  notes: data.notes ?? "",
  status: data.status ?? "Ativo",
  name: data.responsavel ?? data.name ?? "",
  company: data.razaoSocial ?? data.company ?? "",
  phone: data.telefone ?? data.phone ?? "",
  city: data.endereco ?? data.city ?? "",
  createdAt: data.createdAt,
  updatedAt: data.updatedAt,
});

const resolveSellerForWrite = (params: {
  role: "admin" | "seller";
  uid: string;
  bodySellerId: unknown;
  existingSellerId: string | null;
}) => {
  const { role, uid, bodySellerId, existingSellerId } = params;
  if (role === "seller") return uid;
  const nextSellerId =
    typeof bodySellerId === "string" && bodySellerId.trim().length > 0
      ? bodySellerId.trim()
      : null;
  return nextSellerId ?? existingSellerId ?? null;
};

router.get("/clients", requireAuth, requireRole(["admin", "seller"]), async (req, res) => {
  const user = req.user!;
  const requestedSellerId =
    typeof req.query.sellerId === "string" && req.query.sellerId.trim()
      ? req.query.sellerId.trim()
      : undefined;
  const sellerId = user.role === "seller" ? user.uid : requestedSellerId;
  const defaultLimit = user.role === "admin" ? 500 : 100;
  const limitRaw = Number((req.query.limit as string) ?? defaultLimit);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 1000) : defaultLimit;
  const fallbackLimit = Math.min(Math.max(limit * 2, limit), 1000);

  try {
    let query = collection.orderBy("createdAt", "desc");
    if (sellerId) {
      query = query.where("sellerId", "==", sellerId);
    }
    const snapshot = await query.limit(limit).get();
    const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    res.json({ items });
  } catch (error: any) {
    const message = typeof error?.message === "string" ? error.message : "";

    if (error?.code === 9 || message.includes("requires an index")) {
      const snapshot = sellerId
        ? await collection.where("sellerId", "==", sellerId).limit(fallbackLimit).get()
        : await collection.limit(fallbackLimit).get();
      const items = snapshot.docs
        .map((doc) => ({ id: doc.id, ...doc.data() } as any))
        .sort((a, b) => {
          const aTime = Date.parse(a.createdAt ?? "") || 0;
          const bTime = Date.parse(b.createdAt ?? "") || 0;
          return bTime - aTime;
        })
        .slice(0, limit);
      return res.json({ items });
    }

    console.error("Failed to load clients:", error);
    return res.status(500).json({
      message: "Failed to load clients",
      ...(message ? { details: message } : {}),
    });
  }
});

router.post("/clients", requireAuth, requireRole(["admin", "seller"]), async (req, res) => {
  const {
    uid,
    responsavel,
    razaoSocial,
    cnpj,
    endereco,
    telefone,
    email,
    status,
    notes,
    name,
    company,
    phone,
    city,
    sellerId: bodySellerId,
  } = req.body ?? {};

  const responsavelValue = responsavel ?? name ?? "";
  const razaoSocialValue = razaoSocial ?? company ?? "";
  const telefoneValue = telefone ?? phone ?? "";
  const enderecoValue = endereco ?? city ?? "";
  const cnpjValue = cnpj ?? "";

  if (
    !uid ||
    !email ||
    !responsavelValue ||
    !razaoSocialValue ||
    !cnpjValue ||
    !enderecoValue ||
    !telefoneValue
  ) {
    return res.status(400).json({
      message:
        "uid, email, responsavel, razaoSocial, cnpj, endereco and telefone are required",
    });
  }

  const docRef = collection.doc(uid);
  const existing = await docRef.get();
  const existingSellerIdRaw = existing.exists ? (existing.data() as any)?.sellerId : undefined;
  const existingSellerId =
    typeof existingSellerIdRaw === "string" && existingSellerIdRaw.trim().length > 0
      ? existingSellerIdRaw.trim()
      : null;

  if (req.user!.role === "seller" && existingSellerId && existingSellerId !== req.user!.uid) {
    return res.status(403).json({ message: "Forbidden" });
  }

  const ownerSellerId = resolveSellerForWrite({
    role: req.user!.role === "admin" ? "admin" : "seller",
    uid: req.user!.uid,
    bodySellerId,
    existingSellerId,
  });

  await docRef.set(
    {
      responsavel: responsavelValue,
      razaoSocial: razaoSocialValue,
      cnpj: cnpjValue,
      endereco: enderecoValue,
      telefone: telefoneValue,
      email,
      sellerId: ownerSellerId,
      notes: notes ?? "",
      status: status ?? "Ativo",
      name: responsavelValue,
      company: razaoSocialValue,
      phone: telefoneValue,
      city: enderecoValue,
      createdAt: new Date().toISOString(),
    },
    { merge: true }
  );

  res.status(201).json({ id: uid });
});

router.post(
  "/clients/manual",
  requireAuth,
  requireRole(["admin", "seller"]),
  async (req, res) => {
    const {
      responsavel,
      razaoSocial,
      cnpj,
      endereco,
      telefone,
      email,
      status,
      notes,
      name,
      company,
      phone,
      city,
      sellerId: bodySellerId,
    } = req.body ?? {};

    const responsavelValue = responsavel ?? name ?? "";
    const razaoSocialValue = razaoSocial ?? company ?? "";
    const telefoneValue = telefone ?? phone ?? "";
    const enderecoValue = endereco ?? city ?? "";
    const cnpjValue = cnpj ?? "";

    if (
      !responsavelValue ||
      !email ||
      !razaoSocialValue ||
      !cnpjValue ||
      !enderecoValue ||
      !telefoneValue
    ) {
      return res.status(400).json({
        message:
          "responsavel, email, razaoSocial, cnpj, endereco and telefone are required",
      });
    }

    let user = null;
    try {
      user = await firebaseAuth.getUserByEmail(email);
    } catch (error: any) {
      if (error?.code !== "auth/user-not-found") {
        throw error;
      }
    }

    if (!user) {
      const tempPassword = crypto.randomBytes(16).toString("hex");
      user = await firebaseAuth.createUser({
        email,
        displayName: responsavelValue,
        password: tempPassword,
      });
    }

    const docRef = collection.doc(user.uid);
    const existing = await docRef.get();
    const existingSellerIdRaw = existing.exists ? (existing.data() as any)?.sellerId : undefined;
    const existingSellerId =
      typeof existingSellerIdRaw === "string" && existingSellerIdRaw.trim().length > 0
        ? existingSellerIdRaw.trim()
        : null;

    if (req.user!.role === "seller" && existingSellerId && existingSellerId !== req.user!.uid) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const ownerSellerId = resolveSellerForWrite({
      role: req.user!.role === "admin" ? "admin" : "seller",
      uid: req.user!.uid,
      bodySellerId,
      existingSellerId,
    });

    const now = new Date().toISOString();
    await docRef.set(
      {
        responsavel: responsavelValue,
        razaoSocial: razaoSocialValue,
        cnpj: cnpjValue,
        endereco: enderecoValue,
        telefone: telefoneValue,
        email,
        sellerId: ownerSellerId,
        notes: notes ?? "",
        status: status ?? "Ativo",
        name: responsavelValue,
        company: razaoSocialValue,
        phone: telefoneValue,
        city: enderecoValue,
        ...(existing.exists ? { updatedAt: now } : { createdAt: now }),
      },
      { merge: true }
    );

    const claims = user.customClaims ?? {};
    await firebaseAuth.setCustomUserClaims(user.uid, { ...claims, role: "client" });

    const continueBaseUrl = resolvePublicBaseUrls(env.inviteBaseUrls, req)[0];
    const continueUrl = continueBaseUrl
      ? buildAbsoluteUrl(continueBaseUrl, "/login/cliente")
      : undefined;
    let passwordLink: string;
    try {
      passwordLink = continueUrl
        ? await firebaseAuth.generatePasswordResetLink(email, { url: continueUrl })
        : await firebaseAuth.generatePasswordResetLink(email);
    } catch {
      // Fallback sem continue URL caso o dominio nao esteja autorizado no Firebase.
      passwordLink = await firebaseAuth.generatePasswordResetLink(email);
    }

    res.status(201).json({ id: user.uid, passwordLink });
  }
);

router.get("/clients/me", requireAuth, requireRole(["client"]), async (req, res) => {
  const uid = req.user!.uid;
  const doc = await collection.doc(uid).get();
  if (doc.exists) {
    return res.json({ id: doc.id, ...doc.data() });
  }
  const legacyDoc = await legacyCollection.doc(uid).get();
  if (!legacyDoc.exists) {
    return res.status(404).json({ message: "Not found" });
  }
  res.json({ id: legacyDoc.id, ...mapLegacyClient((legacyDoc.data() ?? {}) as Record<string, any>) });
});

router.get(
  "/clients/:id",
  requireAuth,
  requireRole(["admin", "seller", "client"]),
  async (req, res) => {
    const user = req.user!;
    const { id } = req.params;
    if (user.role === "client" && user.uid !== id) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const doc = await collection.doc(id).get();
    if (doc.exists) {
      if (user.role === "seller") {
        const sellerId = (doc.data() as any)?.sellerId;
        if (!sellerId || sellerId !== user.uid) {
          return res.status(404).json({ message: "Not found" });
        }
      }
      return res.json({ id: doc.id, ...doc.data() });
    }

    if (user.role === "seller") {
      return res.status(404).json({ message: "Not found" });
    }

    const legacyDoc = await legacyCollection.doc(id).get();
    if (!legacyDoc.exists) {
      return res.status(404).json({ message: "Not found" });
    }

    res.json({ id: legacyDoc.id, ...mapLegacyClient((legacyDoc.data() ?? {}) as Record<string, any>) });
  }
);

router.patch(
  "/clients/:id",
  requireAuth,
  requireRole(["admin", "seller"]),
  async (req, res) => {
    const { id } = req.params;
    const {
      responsavel,
      razaoSocial,
      cnpj,
      endereco,
      telefone,
      email,
      status,
      notes,
      name,
      company,
      phone,
      city,
      sellerId: bodySellerId,
    } = req.body ?? {};

    const responsavelValue = responsavel ?? name ?? "";
    const razaoSocialValue = razaoSocial ?? company ?? "";
    const telefoneValue = telefone ?? phone ?? "";
    const enderecoValue = endereco ?? city ?? "";
    const cnpjValue = cnpj ?? "";

    const docRef = collection.doc(id);
    const existing = await docRef.get();
    if (!existing.exists) {
      return res.status(404).json({ message: "Not found" });
    }
    const existingSellerIdRaw = (existing.data() as any)?.sellerId;
    const existingSellerId =
      typeof existingSellerIdRaw === "string" && existingSellerIdRaw.trim().length > 0
        ? existingSellerIdRaw.trim()
        : null;

    if (req.user!.role === "seller" && (!existingSellerId || existingSellerId !== req.user!.uid)) {
      return res.status(404).json({ message: "Not found" });
    }

    const ownerSellerId = resolveSellerForWrite({
      role: req.user!.role === "admin" ? "admin" : "seller",
      uid: req.user!.uid,
      bodySellerId,
      existingSellerId,
    });

    await docRef.set(
      {
        ...(responsavelValue && { responsavel: responsavelValue }),
        ...(razaoSocialValue && { razaoSocial: razaoSocialValue }),
        ...(cnpjValue && { cnpj: cnpjValue }),
        ...(enderecoValue && { endereco: enderecoValue }),
        ...(telefoneValue && { telefone: telefoneValue }),
        ...(email && { email }),
        ...(notes && { notes }),
        ...(status && { status }),
        ...(responsavelValue && { name: responsavelValue }),
        ...(razaoSocialValue && { company: razaoSocialValue }),
        ...(telefoneValue && { phone: telefoneValue }),
        ...(enderecoValue && { city: enderecoValue }),
        ...(req.user!.role === "admin" ? { sellerId: ownerSellerId } : {}),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    res.json({ id });
  }
);

router.delete(
  "/clients/:id",
  requireAuth,
  requireRole(["admin", "seller"]),
  async (req, res) => {
    const { id } = req.params;

    const docRef = collection.doc(id);
    const existing = await docRef.get();
    if (!existing.exists) {
      return res.status(404).json({ message: "Not found" });
    }
    const existingSellerId = (existing.data() as any)?.sellerId;
    if (req.user!.role === "seller" && (!existingSellerId || existingSellerId !== req.user!.uid)) {
      return res.status(404).json({ message: "Not found" });
    }

    await docRef.delete();
    res.status(204).send();
  }
);

export default router;
