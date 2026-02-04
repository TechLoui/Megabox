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

router.get("/clients", requireAuth, requireRole(["admin"]), async (_req, res) => {
  const [snapshot, legacySnapshot] = await Promise.all([
    collection.orderBy("createdAt", "desc").limit(50).get(),
    legacyCollection.orderBy("createdAt", "desc").limit(50).get(),
  ]);

  const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  const legacyItems = legacySnapshot.docs.map((doc) => ({
    id: doc.id,
    ...mapLegacyClient(doc.data()),
  }));

  const mergedMap = new Map<string, Record<string, any>>();
  legacyItems.forEach((item) => mergedMap.set(item.id, item));
  items.forEach((item) => {
    const fallback = mergedMap.get(item.id);
    mergedMap.set(item.id, fallback ? mergeClient(item, fallback) : item);
  });

  res.json({ items: Array.from(mergedMap.values()) });
});

router.post("/clients", requireAuth, requireRole(["admin"]), async (req, res) => {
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

  await collection.doc(uid).set(
    {
      responsavel: responsavelValue,
      razaoSocial: razaoSocialValue,
      cnpj: cnpjValue,
      endereco: enderecoValue,
      telefone: telefoneValue,
      email,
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
  requireRole(["admin"]),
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
    const now = new Date().toISOString();
    await docRef.set(
      {
        responsavel: responsavelValue,
        razaoSocial: razaoSocialValue,
        cnpj: cnpjValue,
        endereco: enderecoValue,
        telefone: telefoneValue,
        email,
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

router.get("/clients/me", requireAuth, async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  const doc = await collection.doc(req.user.uid).get();
  if (doc.exists) {
    return res.json({ id: doc.id, ...doc.data() });
  }
  const legacyDoc = await legacyCollection.doc(req.user.uid).get();
  if (!legacyDoc.exists) {
    return res.status(404).json({ message: "Not found" });
  }
  res.json({ id: legacyDoc.id, ...mapLegacyClient((legacyDoc.data() ?? {}) as Record<string, any>) });
});

router.get("/clients/:id", requireAuth, async (req, res) => {
  const { id } = req.params;
  if (req.user?.role === "client" && req.user.uid !== id) {
    return res.status(403).json({ message: "Forbidden" });
  }

  const doc = await collection.doc(id).get();
  if (doc.exists) {
    return res.json({ id: doc.id, ...doc.data() });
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
  requireRole(["admin"]),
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

    await collection.doc(id).set(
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
  requireRole(["admin"]),
  async (req, res) => {
    const { id } = req.params;
    await collection.doc(id).delete();
    res.status(204).send();
  }
);

export default router;
