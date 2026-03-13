import { Router } from "express";
import crypto from "crypto";
import { firestore, firebaseAuth } from "../config/firebase";
import { env } from "../config/env";
import { requireAuth, requireRole } from "../middleware/auth";
import { buildAbsoluteUrl, resolvePublicBaseUrls } from "../lib/public-base-url";

const router = Router();
const collection = firestore.collection("clients");
const legacyCollection = firestore.collection("partners");
const branchCnpjIndexCollection = firestore.collection("client_branch_cnpj_index");
const shipmentsCollection = firestore.collection("shipments");
const documentsCollection = firestore.collection("documents");

const readString = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const pickString = (...values: unknown[]) => {
  for (const value of values) {
    const next = readString(value);
    if (next) return next;
  }
  return "";
};

const sanitizeCnpj = (value: string) => value.replace(/\D/g, "");
const buildBranchCnpjIndexId = (accountId: string, cnpjDigits: string) =>
  `${accountId}__${cnpjDigits}`;

const chunkArray = <T>(items: T[], chunkSize: number) => {
  const chunks: T[][] = [];
  if (chunkSize <= 0) return chunks;
  for (let index = 0; index < items.length; index += chunkSize) {
    chunks.push(items.slice(index, index + chunkSize));
  }
  return chunks;
};

const deleteQueryInBatches = async (
  query: FirebaseFirestore.Query,
  batchSize = 200
) => {
  let deletedCount = 0;
  while (true) {
    const snapshot = await query.limit(batchSize).get();
    if (snapshot.empty) break;
    const batch = firestore.batch();
    snapshot.docs.forEach((doc) => {
      batch.delete(doc.ref);
    });
    await batch.commit();
    deletedCount += snapshot.size;
    if (snapshot.size < batchSize) break;
  }
  return deletedCount;
};

const deleteDocRefsInBatches = async (
  docRefs: FirebaseFirestore.DocumentReference[],
  batchSize = 400
) => {
  let deletedCount = 0;
  const chunks = chunkArray(docRefs, batchSize);
  for (const chunk of chunks) {
    if (!chunk.length) continue;
    const batch = firestore.batch();
    chunk.forEach((docRef) => {
      batch.delete(docRef);
    });
    await batch.commit();
    deletedCount += chunk.length;
  }
  return deletedCount;
};

type BranchRouteErrorCode = "branch-cnpj-conflict" | "branch-not-found";
const createBranchRouteError = (code: BranchRouteErrorCode, message: string) => {
  const error = new Error(message) as Error & { code: BranchRouteErrorCode };
  error.code = code;
  return error;
};

const normalizeClientRecord = (
  id: string,
  data: Record<string, any>
): Record<string, any> => {
  const responsavel = pickString(data.responsavel, data.name);
  const razaoSocial = pickString(data.razaoSocial, data.company);
  const endereco = pickString(data.endereco, data.city);
  const telefone = pickString(data.telefone, data.phone);
  const city = pickString(data.city, data.endereco);
  const state = pickString(data.state, data.uf);
  const accountId = pickString(data.accountId, data.uid) || id;
  const branchName =
    pickString(data.branchName, data.filialNome, data.razaoSocial, data.company) || "Matriz";

  return {
    id,
    ...data,
    responsavel,
    razaoSocial,
    endereco,
    telefone,
    name: responsavel,
    company: razaoSocial,
    phone: telefone,
    city,
    state,
    uf: state,
    accountId,
    branchName,
    isMainBranch: Boolean(data.isMainBranch ?? id === accountId),
  };
};

const mapLegacyClient = (id: string, data: Record<string, any>) =>
  normalizeClientRecord(id, {
    responsavel: data.responsavel ?? data.name ?? "",
    razaoSocial: data.razaoSocial ?? data.company ?? "",
    cnpj: data.cnpj ?? "",
    endereco: data.endereco ?? data.city ?? "",
    telefone: data.telefone ?? data.phone ?? "",
    email: data.email ?? "",
    state: data.state ?? data.uf ?? "",
    notes: data.notes ?? "",
    status: data.status ?? "Ativo",
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
    accountId: id,
    branchName: data.branchName ?? data.razaoSocial ?? data.company ?? "Matriz",
    isMainBranch: true,
  });

const getSellerId = (value: unknown) => {
  const sellerId = readString(value);
  return sellerId || null;
};

const resolveSellerForWrite = (params: {
  role: "admin" | "seller";
  uid: string;
  bodySellerId: unknown;
  existingSellerId: string | null;
}) => {
  const { role, uid, bodySellerId, existingSellerId } = params;
  if (role === "seller") return uid;
  const nextSellerId = getSellerId(bodySellerId);
  return nextSellerId ?? existingSellerId ?? null;
};

const ensureAccountBranches = async (uid: string) => {
  const snapshot = await collection.where("accountId", "==", uid).limit(1000).get();
  const items = snapshot.docs.map((doc) =>
    normalizeClientRecord(doc.id, (doc.data() ?? {}) as Record<string, any>)
  );

  const primaryDoc = await collection.doc(uid).get();
  if (primaryDoc.exists && !items.some((item) => item.id === uid)) {
    items.push(normalizeClientRecord(primaryDoc.id, (primaryDoc.data() ?? {}) as Record<string, any>));
  }

  if (items.length === 0) {
    return [];
  }

  return items.sort((a, b) => {
    const aMain = a.isMainBranch ? 1 : 0;
    const bMain = b.isMainBranch ? 1 : 0;
    if (aMain !== bMain) return bMain - aMain;
    return String(a.branchName ?? "").localeCompare(String(b.branchName ?? ""));
  });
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
    const items = snapshot.docs.map((doc) =>
      normalizeClientRecord(doc.id, (doc.data() ?? {}) as Record<string, any>)
    );
    res.json({ items });
  } catch (error: any) {
    const message = typeof error?.message === "string" ? error.message : "";

    if (error?.code === 9 || message.includes("requires an index")) {
      const snapshot = sellerId
        ? await collection.where("sellerId", "==", sellerId).limit(fallbackLimit).get()
        : await collection.limit(fallbackLimit).get();
      const items = snapshot.docs
        .map((doc) => normalizeClientRecord(doc.id, (doc.data() ?? {}) as Record<string, any>))
        .sort((a, b) => {
          const aTime = Date.parse(String(a.createdAt ?? "")) || 0;
          const bTime = Date.parse(String(b.createdAt ?? "")) || 0;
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
    branchName,
    accountId: bodyAccountId,
    sellerId: bodySellerId,
  } = req.body ?? {};

  const uidValue = readString(uid);
  const responsavelValue = pickString(responsavel, name);
  const razaoSocialValue = pickString(razaoSocial, company);
  const telefoneValue = pickString(telefone, phone);
  const enderecoValue = pickString(endereco, city);
  const cnpjValue = readString(cnpj);
  const emailValue = readString(email);

  if (
    !uidValue ||
    !emailValue ||
    !responsavelValue ||
    !razaoSocialValue ||
    !cnpjValue ||
    !enderecoValue ||
    !telefoneValue
  ) {
    return res.status(400).json({
      message: "uid, email, responsavel, razaoSocial, cnpj, endereco and telefone are required",
    });
  }

  const docRef = collection.doc(uidValue);
  const existing = await docRef.get();
  const existingData = existing.exists ? ((existing.data() ?? {}) as Record<string, any>) : {};
  const existingSellerId = getSellerId(existingData.sellerId);
  const existingAccountId = pickString(existingData.accountId, existingData.uid);

  if (req.user!.role === "seller" && existingSellerId && existingSellerId !== req.user!.uid) {
    return res.status(403).json({ message: "Forbidden" });
  }

  const ownerSellerId = resolveSellerForWrite({
    role: req.user!.role === "admin" ? "admin" : "seller",
    uid: req.user!.uid,
    bodySellerId,
    existingSellerId,
  });

  const resolvedAccountId =
    req.user!.role === "admin"
      ? pickString(bodyAccountId, existingAccountId) || uidValue
      : existingAccountId || uidValue;
  const resolvedBranchName =
    pickString(branchName, existingData.branchName) ||
    (resolvedAccountId === uidValue ? "Matriz" : razaoSocialValue);
  const now = new Date().toISOString();

  await docRef.set(
    {
      responsavel: responsavelValue,
      razaoSocial: razaoSocialValue,
      cnpj: cnpjValue,
      endereco: enderecoValue,
      telefone: telefoneValue,
      email: emailValue,
      sellerId: ownerSellerId,
      accountId: resolvedAccountId,
      branchName: resolvedBranchName,
      isMainBranch: resolvedAccountId === uidValue,
      notes: notes ?? "",
      status: status ?? "Ativo",
      name: responsavelValue,
      company: razaoSocialValue,
      phone: telefoneValue,
      city: readString(city) || enderecoValue,
      ...(existing.exists ? { updatedAt: now } : { createdAt: now }),
    },
    { merge: true }
  );

  res.status(201).json({ id: uidValue });
});

router.post("/clients/manual", requireAuth, requireRole(["admin", "seller"]), async (req, res) => {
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
    branchName,
    sellerId: bodySellerId,
  } = req.body ?? {};

  const responsavelValue = pickString(responsavel, name);
  const razaoSocialValue = pickString(razaoSocial, company);
  const telefoneValue = pickString(telefone, phone);
  const enderecoValue = pickString(endereco, city);
  const cnpjValue = readString(cnpj);
  const emailValue = readString(email);

  if (
    !responsavelValue ||
    !emailValue ||
    !razaoSocialValue ||
    !cnpjValue ||
    !enderecoValue ||
    !telefoneValue
  ) {
    return res.status(400).json({
      message: "responsavel, email, razaoSocial, cnpj, endereco and telefone are required",
    });
  }

  let user = null;
  try {
    user = await firebaseAuth.getUserByEmail(emailValue);
  } catch (error: any) {
    if (error?.code !== "auth/user-not-found") {
      throw error;
    }
  }

  if (!user) {
    const tempPassword = crypto.randomBytes(16).toString("hex");
    user = await firebaseAuth.createUser({
      email: emailValue,
      displayName: responsavelValue,
      password: tempPassword,
    });
  }

  const docRef = collection.doc(user.uid);
  const existing = await docRef.get();
  const existingData = existing.exists ? ((existing.data() ?? {}) as Record<string, any>) : {};
  const existingSellerId = getSellerId(existingData.sellerId);
  const existingAccountId = pickString(existingData.accountId, existingData.uid);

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
  const resolvedAccountId = existingAccountId || user.uid;
  const resolvedBranchName = pickString(branchName, existingData.branchName) || "Matriz";

  await docRef.set(
    {
      responsavel: responsavelValue,
      razaoSocial: razaoSocialValue,
      cnpj: cnpjValue,
      endereco: enderecoValue,
      telefone: telefoneValue,
      email: emailValue,
      sellerId: ownerSellerId,
      accountId: resolvedAccountId,
      branchName: resolvedBranchName,
      isMainBranch: true,
      notes: notes ?? "",
      status: status ?? "Ativo",
      name: responsavelValue,
      company: razaoSocialValue,
      phone: telefoneValue,
      city: readString(city) || enderecoValue,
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
      ? await firebaseAuth.generatePasswordResetLink(emailValue, { url: continueUrl })
      : await firebaseAuth.generatePasswordResetLink(emailValue);
  } catch {
    // Fallback sem continue URL caso o dominio nao esteja autorizado no Firebase.
    passwordLink = await firebaseAuth.generatePasswordResetLink(emailValue);
  }

  res.status(201).json({ id: user.uid, passwordLink });
});

router.get("/clients/me/branches", requireAuth, requireRole(["client"]), async (req, res) => {
  const uid = req.user!.uid;
  const items = await ensureAccountBranches(uid);
  if (items.length > 0) {
    return res.json({ accountId: uid, items });
  }

  const legacyDoc = await legacyCollection.doc(uid).get();
  if (!legacyDoc.exists) {
    return res.json({ accountId: uid, items: [] });
  }
  return res.json({
    accountId: uid,
    items: [mapLegacyClient(legacyDoc.id, (legacyDoc.data() ?? {}) as Record<string, any>)],
  });
});

router.post("/clients/me/branches", requireAuth, requireRole(["client"]), async (req, res) => {
  const uid = req.user!.uid;
  const {
    branchName,
    nomeFilial,
    razaoSocial,
    company,
    cnpj,
    city,
    state,
    uf,
    endereco,
    responsavel,
    name,
    telefone,
    phone,
    status,
    notes,
  } = req.body ?? {};

  const branchNameValue = pickString(branchName, nomeFilial);
  const cnpjValue = readString(cnpj);
  const cityValue = readString(city);
  const stateValue = pickString(state, uf);
  const enderecoValue = pickString(endereco, city);
  const responsavelValue = pickString(responsavel, name);
  const razaoSocialValue = pickString(razaoSocial, company);
  const telefoneValue = pickString(telefone, phone);

  if (!branchNameValue || !cnpjValue || !cityValue || !stateValue) {
    return res.status(400).json({ message: "branchName, cnpj, city and state are required" });
  }

  const accountBranches = await ensureAccountBranches(uid);
  const cnpjDigits = sanitizeCnpj(cnpjValue);
  if (cnpjDigits && accountBranches.some((item) => sanitizeCnpj(readString(item.cnpj)) === cnpjDigits)) {
    return res.status(409).json({ message: "Branch with this CNPJ already exists" });
  }

  const template = accountBranches[0];
  const now = new Date().toISOString();
  const docRef = collection.doc();
  const payload = {
    accountId: uid,
    branchName: branchNameValue,
    isMainBranch: false,
    responsavel: responsavelValue || readString(template?.responsavel) || "",
    razaoSocial: razaoSocialValue || readString(template?.razaoSocial) || "",
    cnpj: cnpjValue,
    endereco: enderecoValue || cityValue,
    telefone: telefoneValue || readString(template?.telefone) || "",
    email: readString(template?.email) || req.user?.email || "",
    sellerId: getSellerId(template?.sellerId),
    notes: readString(notes) || readString(template?.notes),
    status: readString(status) || readString(template?.status) || "Ativo",
    name: responsavelValue || readString(template?.name) || "",
    company: razaoSocialValue || readString(template?.company) || "",
    phone: telefoneValue || readString(template?.phone) || "",
    city: cityValue,
    state: stateValue,
    uf: stateValue,
    createdAt: now,
    updatedAt: now,
  };
  try {
    await firestore.runTransaction(async (tx) => {
      if (cnpjDigits) {
        const indexRef = branchCnpjIndexCollection.doc(buildBranchCnpjIndexId(uid, cnpjDigits));
        const indexSnap = await tx.get(indexRef);
        const takenByBranchId = readString((indexSnap.data() ?? {}).branchId);
        if (takenByBranchId && takenByBranchId !== docRef.id) {
          const takenDoc = await tx.get(collection.doc(takenByBranchId));
          if (takenDoc.exists) {
            const takenData = (takenDoc.data() ?? {}) as Record<string, any>;
            const takenAccountId = pickString(takenData.accountId, takenData.uid, takenDoc.id);
            if (takenAccountId === uid) {
              throw createBranchRouteError(
                "branch-cnpj-conflict",
                "Branch with this CNPJ already exists"
              );
            }
          }
        }
        tx.set(
          indexRef,
          {
            accountId: uid,
            branchId: docRef.id,
            cnpjDigits,
            createdAt: readString((indexSnap.data() ?? {}).createdAt) || now,
            updatedAt: now,
          },
          { merge: true }
        );
      }
      tx.set(docRef, payload, { merge: true });
    });
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === "branch-cnpj-conflict") {
      return res.status(409).json({ message: "Branch with this CNPJ already exists" });
    }
    throw error;
  }

  res.status(201).json(normalizeClientRecord(docRef.id, payload));
});

router.patch("/clients/me/branches/:id", requireAuth, requireRole(["client"]), async (req, res) => {
  const uid = req.user!.uid;
  const { id } = req.params;
  const docRef = collection.doc(id);
  const existing = await docRef.get();
  if (!existing.exists) {
    return res.status(404).json({ message: "Not found" });
  }

  const existingData = normalizeClientRecord(
    existing.id,
    (existing.data() ?? {}) as Record<string, any>
  );
  if (existingData.accountId !== uid) {
    return res.status(404).json({ message: "Not found" });
  }

  const {
    branchName,
    nomeFilial,
    razaoSocial,
    company,
    cnpj,
    city,
    state,
    uf,
    endereco,
    responsavel,
    name,
    telefone,
    phone,
    status,
    notes,
  } = req.body ?? {};

  const branchNameValue = pickString(branchName, nomeFilial);
  const razaoSocialValue = pickString(razaoSocial, company);
  const responsavelValue = pickString(responsavel, name);
  const telefoneValue = pickString(telefone, phone);
  const cidadeValue = readString(city);
  const stateValue = pickString(state, uf);
  const enderecoValue = pickString(endereco);
  const cnpjValue = readString(cnpj);

  if (
    !branchNameValue &&
    !razaoSocialValue &&
    !responsavelValue &&
    !telefoneValue &&
    !cidadeValue &&
    !stateValue &&
    !enderecoValue &&
    !cnpjValue &&
    !readString(status) &&
    typeof notes !== "string"
  ) {
    return res.status(400).json({ message: "No fields to update" });
  }

  const statusValue = readString(status);
  const now = new Date().toISOString();
  const patchPayload = {
    ...(branchNameValue && { branchName: branchNameValue }),
    ...(razaoSocialValue && { razaoSocial: razaoSocialValue, company: razaoSocialValue }),
    ...(responsavelValue && { responsavel: responsavelValue, name: responsavelValue }),
    ...(telefoneValue && { telefone: telefoneValue, phone: telefoneValue }),
    ...(cnpjValue && { cnpj: cnpjValue }),
    ...(cidadeValue && { city: cidadeValue }),
    ...(stateValue && { state: stateValue, uf: stateValue }),
    ...(enderecoValue && { endereco: enderecoValue }),
    ...(statusValue && { status: statusValue }),
    ...(typeof notes === "string" ? { notes } : {}),
    updatedAt: now,
  };

  try {
    if (cnpjValue) {
      const cnpjDigits = sanitizeCnpj(cnpjValue);
      const accountBranches = await ensureAccountBranches(uid);
      if (
        cnpjDigits &&
        accountBranches.some(
          (item) => item.id !== id && sanitizeCnpj(readString(item.cnpj)) === cnpjDigits
        )
      ) {
        return res.status(409).json({ message: "Branch with this CNPJ already exists" });
      }

      await firestore.runTransaction(async (tx) => {
        const currentSnap = await tx.get(docRef);
        if (!currentSnap.exists) {
          throw createBranchRouteError("branch-not-found", "Not found");
        }
        const currentData = normalizeClientRecord(
          currentSnap.id,
          (currentSnap.data() ?? {}) as Record<string, any>
        );
        if (currentData.accountId !== uid) {
          throw createBranchRouteError("branch-not-found", "Not found");
        }

        const currentCnpjDigits = sanitizeCnpj(readString(currentData.cnpj));

        if (cnpjDigits) {
          const indexRef = branchCnpjIndexCollection.doc(buildBranchCnpjIndexId(uid, cnpjDigits));
          const indexSnap = await tx.get(indexRef);
          const takenByBranchId = readString((indexSnap.data() ?? {}).branchId);
          if (takenByBranchId && takenByBranchId !== id) {
            const takenDoc = await tx.get(collection.doc(takenByBranchId));
            if (takenDoc.exists) {
              const takenData = (takenDoc.data() ?? {}) as Record<string, any>;
              const takenAccountId = pickString(takenData.accountId, takenData.uid, takenDoc.id);
              if (takenAccountId === uid) {
                throw createBranchRouteError(
                  "branch-cnpj-conflict",
                  "Branch with this CNPJ already exists"
                );
              }
            }
          }
          tx.set(
            indexRef,
            {
              accountId: uid,
              branchId: id,
              cnpjDigits,
              createdAt: readString((indexSnap.data() ?? {}).createdAt) || now,
              updatedAt: now,
            },
            { merge: true }
          );
        }

        if (currentCnpjDigits && currentCnpjDigits !== cnpjDigits) {
          tx.delete(branchCnpjIndexCollection.doc(buildBranchCnpjIndexId(uid, currentCnpjDigits)));
        }

        tx.set(docRef, patchPayload, { merge: true });
      });
    } else {
      await docRef.set(patchPayload, { merge: true });
    }
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === "branch-cnpj-conflict") {
      return res.status(409).json({ message: "Branch with this CNPJ already exists" });
    }
    if (code === "branch-not-found") {
      return res.status(404).json({ message: "Not found" });
    }
    throw error;
  }

  res.json({ id });
});

router.get("/clients/me", requireAuth, requireRole(["client"]), async (req, res) => {
  const uid = req.user!.uid;
  const requestedBranchId = readString(req.query.branchId);
  const accountBranches = await ensureAccountBranches(uid);

  if (accountBranches.length > 0) {
    const defaultBranch =
      accountBranches.find((item) => item.id === uid || item.isMainBranch) ?? accountBranches[0];
    const selected = requestedBranchId
      ? accountBranches.find((item) => item.id === requestedBranchId)
      : defaultBranch;
    if (!selected) {
      return res.status(404).json({ message: "Not found" });
    }
    return res.json(selected);
  }

  const legacyDoc = await legacyCollection.doc(uid).get();
  if (!legacyDoc.exists) {
    return res.status(404).json({ message: "Not found" });
  }
  return res.json(mapLegacyClient(legacyDoc.id, (legacyDoc.data() ?? {}) as Record<string, any>));
});

router.get(
  "/clients/:id",
  requireAuth,
  requireRole(["admin", "seller", "client"]),
  async (req, res) => {
    const user = req.user!;
    const { id } = req.params;

    const doc = await collection.doc(id).get();
    if (doc.exists) {
      const data = normalizeClientRecord(doc.id, (doc.data() ?? {}) as Record<string, any>);

      if (user.role === "seller") {
        const sellerId = getSellerId(data.sellerId);
        if (!sellerId || sellerId !== user.uid) {
          return res.status(404).json({ message: "Not found" });
        }
      }

      if (user.role === "client" && data.accountId !== user.uid) {
        return res.status(403).json({ message: "Forbidden" });
      }

      return res.json(data);
    }

    if (user.role === "seller") {
      return res.status(404).json({ message: "Not found" });
    }

    if (user.role === "client" && user.uid !== id) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const legacyDoc = await legacyCollection.doc(id).get();
    if (!legacyDoc.exists) {
      return res.status(404).json({ message: "Not found" });
    }

    res.json(mapLegacyClient(legacyDoc.id, (legacyDoc.data() ?? {}) as Record<string, any>));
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
      branchName,
      accountId: bodyAccountId,
      sellerId: bodySellerId,
    } = req.body ?? {};

    const responsavelValue = pickString(responsavel, name);
    const razaoSocialValue = pickString(razaoSocial, company);
    const telefoneValue = pickString(telefone, phone);
    const enderecoValue = pickString(endereco, city);
    const cnpjValue = readString(cnpj);

    const docRef = collection.doc(id);
    const existing = await docRef.get();
    if (!existing.exists) {
      return res.status(404).json({ message: "Not found" });
    }
    const existingData = normalizeClientRecord(
      existing.id,
      (existing.data() ?? {}) as Record<string, any>
    );
    const existingSellerId = getSellerId(existingData.sellerId);

    if (req.user!.role === "seller" && (!existingSellerId || existingSellerId !== req.user!.uid)) {
      return res.status(404).json({ message: "Not found" });
    }

    const ownerSellerId = resolveSellerForWrite({
      role: req.user!.role === "admin" ? "admin" : "seller",
      uid: req.user!.uid,
      bodySellerId,
      existingSellerId,
    });
    const nextAccountId =
      req.user!.role === "admin"
        ? pickString(bodyAccountId, existingData.accountId) || id
        : existingData.accountId;

    await docRef.set(
      {
        ...(responsavelValue && { responsavel: responsavelValue }),
        ...(razaoSocialValue && { razaoSocial: razaoSocialValue }),
        ...(cnpjValue && { cnpj: cnpjValue }),
        ...(enderecoValue && { endereco: enderecoValue }),
        ...(telefoneValue && { telefone: telefoneValue }),
        ...(readString(email) && { email: readString(email) }),
        ...(typeof notes === "string" ? { notes } : {}),
        ...(readString(status) && { status: readString(status) }),
        ...(responsavelValue && { name: responsavelValue }),
        ...(razaoSocialValue && { company: razaoSocialValue }),
        ...(telefoneValue && { phone: telefoneValue }),
        ...(enderecoValue && { city: enderecoValue }),
        ...(pickString(branchName) && { branchName: pickString(branchName) }),
        accountId: nextAccountId,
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
    const existingSellerId = getSellerId((existing.data() as any)?.sellerId);
    if (req.user!.role === "seller" && (!existingSellerId || existingSellerId !== req.user!.uid)) {
      return res.status(404).json({ message: "Not found" });
    }
    const existingData = normalizeClientRecord(
      existing.id,
      (existing.data() ?? {}) as Record<string, any>
    );
    const accountId = pickString(existingData.accountId, existing.id) || existing.id;

    const branchById = new Map<string, Record<string, any>>();
    const accountBranchesSnapshot = await collection.where("accountId", "==", accountId).limit(1000).get();
    accountBranchesSnapshot.docs.forEach((branchDoc) => {
      branchById.set(branchDoc.id, (branchDoc.data() ?? {}) as Record<string, any>);
    });

    if (!branchById.has(existing.id)) {
      branchById.set(existing.id, (existing.data() ?? {}) as Record<string, any>);
    }

    const accountDoc = await collection.doc(accountId).get();
    if (accountDoc.exists) {
      branchById.set(accountDoc.id, (accountDoc.data() ?? {}) as Record<string, any>);
    }

    if (req.user!.role === "seller") {
      for (const branchData of branchById.values()) {
        const sellerId = getSellerId(branchData.sellerId);
        if (!sellerId || sellerId !== req.user!.uid) {
          return res.status(404).json({ message: "Not found" });
        }
      }
    }

    const branchIds = Array.from(branchById.keys());

    await deleteQueryInBatches(shipmentsCollection.where("clientAccountId", "==", accountId));

    for (const branchChunk of chunkArray(branchIds, 30)) {
      if (!branchChunk.length) continue;
      await deleteQueryInBatches(shipmentsCollection.where("clientId", "in", branchChunk));
      await deleteQueryInBatches(shipmentsCollection.where("clientBranchId", "in", branchChunk));
      await deleteQueryInBatches(documentsCollection.where("clientId", "in", branchChunk));
    }

    const branchIndexRefByPath = new Map<string, FirebaseFirestore.DocumentReference>();
    for (const [branchId, branchData] of branchById.entries()) {
      const cnpjDigits = sanitizeCnpj(readString(branchData.cnpj));
      if (!cnpjDigits) continue;
      const accountIndexRef = branchCnpjIndexCollection.doc(
        buildBranchCnpjIndexId(accountId, cnpjDigits)
      );
      branchIndexRefByPath.set(accountIndexRef.path, accountIndexRef);
      if (branchId === accountId) {
        const mainIndexRef = branchCnpjIndexCollection.doc(
          buildBranchCnpjIndexId(branchId, cnpjDigits)
        );
        branchIndexRefByPath.set(mainIndexRef.path, mainIndexRef);
      }
    }
    await deleteDocRefsInBatches(Array.from(branchIndexRefByPath.values()));

    const branchDocRefs = branchIds.map((branchId) => collection.doc(branchId));
    await deleteDocRefsInBatches(branchDocRefs);

    try {
      await firebaseAuth.deleteUser(accountId);
    } catch (error: any) {
      if (error?.code !== "auth/user-not-found") {
        console.error("Failed to delete Firebase auth user for client:", error);
      }
    }

    res.status(204).send();
  }
);

export default router;
