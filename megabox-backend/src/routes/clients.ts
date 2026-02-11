import { Router } from "express";
import crypto from "crypto";
import { firestore, firebaseAuth } from "../config/firebase";
import { env } from "../config/env";
import { requireAuth, requireRole } from "../middleware/auth";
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

const mergeClient = (primary: Record<string, any>, fallback: Record<string, any>) => ({
  ...fallback,
  ...primary,
  responsavel: primary.responsavel || primary.name || fallback.responsavel || fallback.name,
  razaoSocial: primary.razaoSocial || primary.company || fallback.razaoSocial || fallback.company,
  cnpj: primary.cnpj || fallback.cnpj,
  endereco: primary.endereco || primary.city || fallback.endereco || fallback.city,
  telefone: primary.telefone || primary.phone || fallback.telefone || fallback.phone,
  email: primary.email || fallback.email,
});

router.get("/clients", requireAuth, requireRole(["seller"]), async (req, res) => {
  const sellerId = req.user!.uid;

  try {
    const snapshot = await collection
      .where("sellerId", "==", sellerId)
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();

    const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    res.json({ items });
  } catch (error: any) {
    const message = typeof error?.message === "string" ? error.message : "";

    if (error?.code === 9 || message.includes("requires an index")) {
      const snapshot = await collection.where("sellerId", "==", sellerId).limit(200).get();
      const items = snapshot.docs
        .map((doc) => ({ id: doc.id, ...doc.data() } as any))
        .sort((a, b) => {
          const aTime = Date.parse(a.createdAt ?? "") || 0;
          const bTime = Date.parse(b.createdAt ?? "") || 0;
          return bTime - aTime;
        })
        .slice(0, 50);
      return res.json({ items });
    }

    console.error("Failed to load clients:", error);
    return res.status(500).json({
      message: "Failed to load clients",
      ...(message ? { details: message } : {}),
    });
  }
});

router.post("/clients", requireAuth, requireRole(["seller"]), async (req, res) => {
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
  const existingSellerId = existing.exists ? (existing.data() as any)?.sellerId : undefined;
  if (existingSellerId && existingSellerId !== req.user!.uid) {
    return res.status(403).json({ message: "Forbidden" });
  }

  await collection.doc(uid).set(
    {
      responsavel: responsavelValue,
      razaoSocial: razaoSocialValue,
      cnpj: cnpjValue,
      endereco: enderecoValue,
      telefone: telefoneValue,
      email,
      sellerId: req.user!.uid,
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
  requireRole(["seller"]),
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

    await firebaseAuth.setCustomUserClaims(user.uid, { role: "client" });

    const docRef = collection.doc(user.uid);
    const existing = await docRef.get();
    const existingSellerId = existing.exists ? (existing.data() as any)?.sellerId : undefined;
    if (existingSellerId && existingSellerId !== req.user!.uid) {
      return res.status(403).json({ message: "Forbidden" });
    }
    const now = new Date().toISOString();
    await docRef.set(
      {
        responsavel: responsavelValue,
        razaoSocial: razaoSocialValue,
        cnpj: cnpjValue,
        endereco: enderecoValue,
        telefone: telefoneValue,
        email,
        sellerId: req.user!.uid,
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

    const continueUrl = env.inviteBaseUrl
      ? `${env.inviteBaseUrl.replace(/\/$/, "")}/login/cliente`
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

router.get("/clients/:id", requireAuth, requireRole(["seller", "client"]), async (req, res) => {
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
});

router.patch(
  "/clients/:id",
  requireAuth,
  requireRole(["seller"]),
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
    const existingSellerId = (existing.data() as any)?.sellerId;
    if (!existingSellerId || existingSellerId !== req.user!.uid) {
      return res.status(404).json({ message: "Not found" });
    }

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
  requireRole(["seller"]),
  async (req, res) => {
    const { id } = req.params;

    const docRef = collection.doc(id);
    const existing = await docRef.get();
    if (!existing.exists) {
      return res.status(404).json({ message: "Not found" });
    }
    const existingSellerId = (existing.data() as any)?.sellerId;
    if (!existingSellerId || existingSellerId !== req.user!.uid) {
      return res.status(404).json({ message: "Not found" });
    }

    await docRef.delete();
    res.status(204).send();
  }
);

export default router;
