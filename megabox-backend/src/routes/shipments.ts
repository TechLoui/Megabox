import { Router } from "express";
import { firestore } from "../config/firebase";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();
const collection = firestore.collection("shipments");
const clientsCollection = firestore.collection("clients");

const readString = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const getSellerId = (value: unknown) => {
  const sellerId = readString(value);
  return sellerId || null;
};

const resolveShipmentBranchId = (data: Record<string, any> | undefined) =>
  readString(data?.clientBranchId) || readString(data?.clientId);

const loadClientBranch = async (branchId: string) => {
  if (!branchId) return null;
  const doc = await clientsCollection.doc(branchId).get();
  if (!doc.exists) return null;
  const data = (doc.data() ?? {}) as Record<string, any>;
  const accountId = readString(data.accountId) || doc.id;
  const sellerId = getSellerId(data.sellerId);
  const branchName =
    readString(data.branchName) ||
    readString(data.razaoSocial) ||
    readString(data.company) ||
    "Filial";
  return {
    id: doc.id,
    data,
    accountId,
    sellerId,
    branchName,
  };
};

const resolveClientScopeBranchId = (req: any) =>
  readString(req.query?.branchId) ||
  readString(req.query?.clientBranchId) ||
  readString(req.query?.clientId) ||
  readString(req.body?.branchId) ||
  readString(req.body?.clientBranchId) ||
  readString(req.body?.clientId);

const ensureClientBranchScope = async (req: any) => {
  const branchId = resolveClientScopeBranchId(req);
  if (!branchId) {
    return { ok: false as const, status: 400, message: "branchId is required" };
  }

  const branch = await loadClientBranch(branchId);
  if (!branch) {
    if (branchId === req.user!.uid) {
      return { ok: true as const, branchId, branch: null };
    }
    return { ok: false as const, status: 404, message: "Not found" };
  }

  if (branch.accountId !== req.user!.uid) {
    return { ok: false as const, status: 404, message: "Not found" };
  }

  return { ok: true as const, branchId, branch };
};

type ShipmentIssueReport = {
  id: string;
  description: string;
  photos: string[];
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  resolved: boolean;
  resolvedAt?: string;
  resolvedBy?: string;
  resolutionNote?: string;
};

type ShipmentAccessContext = {
  docRef: FirebaseFirestore.DocumentReference;
  data: Record<string, any>;
  branchId: string;
  branch: Awaited<ReturnType<typeof loadClientBranch>> | null;
  ownerSellerId: string | null;
};

const toIsoDate = (value: unknown) => {
  const text = readString(value);
  if (!text) return "";
  const parsed = Date.parse(text);
  if (Number.isNaN(parsed)) return "";
  return new Date(parsed).toISOString();
};

const normalizeIssueReports = (data: Record<string, any> | undefined): ShipmentIssueReport[] => {
  const nowIso = new Date().toISOString();
  const source = Array.isArray(data?.issueReports) ? (data?.issueReports as any[]) : [];
  const normalized = source
    .map((raw, index) => {
      const description = readString(raw?.description);
      const photos = Array.isArray(raw?.photos)
        ? raw.photos.map((item: unknown) => readString(item)).filter(Boolean)
        : [];
      if (!description && photos.length === 0) {
        return null;
      }
      const createdAt = toIsoDate(raw?.createdAt) || nowIso;
      const updatedAt = toIsoDate(raw?.updatedAt) || createdAt;
      return {
        id: readString(raw?.id) || `issue-${index + 1}`,
        description,
        photos,
        createdAt,
        updatedAt,
        createdBy: readString(raw?.createdBy),
        resolved: Boolean(raw?.resolved),
        ...(toIsoDate(raw?.resolvedAt) ? { resolvedAt: toIsoDate(raw?.resolvedAt) } : {}),
        ...(readString(raw?.resolvedBy) ? { resolvedBy: readString(raw?.resolvedBy) } : {}),
        ...(readString(raw?.resolutionNote)
          ? { resolutionNote: readString(raw?.resolutionNote) }
          : {}),
      } as ShipmentIssueReport;
    })
    .filter((item): item is ShipmentIssueReport => Boolean(item))
    .sort((a, b) => {
      const aTime = Date.parse(a.createdAt) || 0;
      const bTime = Date.parse(b.createdAt) || 0;
      return bTime - aTime;
    });

  if (normalized.length > 0) {
    return normalized;
  }

  const legacyDescription = readString(data?.issueDescription);
  const legacyPhotos = Array.isArray(data?.issuePhotos)
    ? data.issuePhotos.map((item: unknown) => readString(item)).filter(Boolean)
    : [];
  if (!legacyDescription && legacyPhotos.length === 0) {
    return [];
  }

  const createdAt = toIsoDate(data?.updatedAt) || toIsoDate(data?.createdAt) || nowIso;
  return [
    {
      id: "legacy-issue",
      description: legacyDescription || "Problema reportado",
      photos: legacyPhotos,
      createdAt,
      updatedAt: createdAt,
      createdBy: readString(data?.clientAccountId),
      resolved: false,
    },
  ];
};

const summarizeIssueState = (reports: ShipmentIssueReport[]) => {
  const current = reports.find((item) => !item.resolved) ?? reports[0];
  return {
    issueDescription: current?.description ?? "",
    issuePhotos: current?.photos ?? [],
    unresolvedCount: reports.filter((item) => !item.resolved).length,
  };
};

const buildShipmentResponse = (id: string, data: Record<string, any>) => {
  const issueReports = normalizeIssueReports(data);
  const issueSummary = summarizeIssueState(issueReports);
  return {
    id,
    ...data,
    issueReports,
    issueDescription: issueSummary.issueDescription,
    issuePhotos: issueSummary.issuePhotos,
    issueUnresolvedCount: issueSummary.unresolvedCount,
  };
};

const createIssueId = () => `issue-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const getShipmentAccessContext = async (shipmentId: string): Promise<ShipmentAccessContext | null> => {
  const docRef = collection.doc(shipmentId);
  const existing = await docRef.get();
  if (!existing.exists) return null;
  const data = (existing.data() ?? {}) as Record<string, any>;
  const branchId = resolveShipmentBranchId(data);
  const branch = branchId ? await loadClientBranch(branchId) : null;
  const ownerSellerId = getSellerId(data?.sellerId) ?? branch?.sellerId ?? null;
  return {
    docRef,
    data,
    branchId,
    branch,
    ownerSellerId,
  };
};

const canClientAccessShipment = (
  context: ShipmentAccessContext,
  userUid: string,
  scopedBranchId?: string
) => {
  if (!context.branchId) return false;
  if (scopedBranchId && context.branchId !== scopedBranchId) return false;
  if (context.branch) {
    return context.branch.accountId === userUid;
  }
  return context.branchId === userUid;
};

const canSellerAccessShipment = (context: ShipmentAccessContext, userUid: string) => {
  return Boolean(context.ownerSellerId && context.ownerSellerId === userUid);
};

router.get(
  "/shipments",
  requireAuth,
  requireRole(["admin", "seller", "client"]),
  async (req, res) => {
    const requestedClientId = readString(req.query.clientId);
    const requestedBranchId = readString(req.query.branchId);
    const requestedSellerId = readString(req.query.sellerId);

    const isClient = req.user?.role === "client";
    const isSeller = req.user?.role === "seller";
    const isAdmin = req.user?.role === "admin";
    const defaultLimit = isAdmin ? 500 : 200;
    const limitRaw = Number((req.query.limit as string) ?? defaultLimit);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 1000) : defaultLimit;
    const fallbackLimit = Math.min(Math.max(limit * 2, limit), 1000);

    let clientScopedBranchId = "";
    if (isClient) {
      const scope = await ensureClientBranchScope(req);
      if (!scope.ok) {
        return res.status(scope.status).json({ message: scope.message });
      }
      clientScopedBranchId = scope.branchId;
    }

    const resolvedClientId = isClient ? clientScopedBranchId : requestedBranchId || requestedClientId;
    const sellerId = isSeller ? req.user!.uid : isAdmin ? requestedSellerId || undefined : undefined;

    if (isSeller && resolvedClientId) {
      const branch = await loadClientBranch(resolvedClientId);
      const ownerSellerId = branch?.sellerId;
      if (!branch || !ownerSellerId || ownerSellerId !== sellerId) {
        return res.status(404).json({ message: "Not found" });
      }
    }

    try {
      let query = collection.orderBy("createdAt", "desc");

      if (isClient && resolvedClientId) {
        query = query.where("clientBranchId", "==", resolvedClientId);
      } else {
        if (sellerId) {
          query = query.where("sellerId", "==", sellerId);
        }
        if (resolvedClientId) {
          query = query.where("clientId", "==", resolvedClientId);
        }
      }

      const snapshot = await query.limit(limit).get();
      const items = snapshot.docs.map((doc) =>
        buildShipmentResponse(doc.id, (doc.data() ?? {}) as Record<string, any>)
      );
      return res.json({ items });
    } catch (error: any) {
      const message = typeof error?.message === "string" ? error.message : "";

      // Firestore may require composite indexes. When missing, avoid crashing the API
      // and fall back to a simpler query + in-memory sort.
      if (error?.code === 9 || message.includes("requires an index")) {
        try {
          let snapshot: FirebaseFirestore.QuerySnapshot;

          if (isClient && resolvedClientId) {
            snapshot = await collection
              .where("clientBranchId", "==", resolvedClientId)
              .limit(fallbackLimit)
              .get();
          } else if (sellerId && resolvedClientId) {
            snapshot = await collection.where("clientId", "==", resolvedClientId).limit(fallbackLimit).get();
          } else if (sellerId) {
            snapshot = await collection.where("sellerId", "==", sellerId).limit(fallbackLimit).get();
          } else if (resolvedClientId) {
            snapshot = await collection.where("clientId", "==", resolvedClientId).limit(fallbackLimit).get();
          } else {
            snapshot = await collection.limit(fallbackLimit).get();
          }

          const items = snapshot.docs
            .map((doc) => buildShipmentResponse(doc.id, (doc.data() ?? {}) as Record<string, any>))
            .filter((item) => {
              const seller = readString((item as Record<string, unknown>).sellerId);
              if (sellerId && seller && seller !== sellerId) return false;
              return true;
            })
            .sort((a, b) => {
              const aTime = Date.parse(readString((a as Record<string, unknown>).createdAt)) || 0;
              const bTime = Date.parse(readString((b as Record<string, unknown>).createdAt)) || 0;
              return bTime - aTime;
            })
            .slice(0, limit);
          return res.json({ items });
        } catch (fallbackError) {
          console.error("Failed to load shipments (fallback):", fallbackError);
        }
      }

      console.error("Failed to load shipments:", error);
      return res.status(500).json({
        message: "Failed to load shipments",
        ...(message ? { details: message } : {}),
      });
    }
  }
);

router.post("/shipments", requireAuth, requireRole(["admin", "seller"]), async (req, res) => {
  const {
    clientId,
    clientBranchId,
    code,
    description,
    eta,
    status,
    photos,
    documents,
    sellerId,
  } = req.body ?? {};
  const requestedAccountId = readString(clientId);
  const requestedBranchId = readString(clientBranchId);
  const resolvedBranchId = requestedBranchId || requestedAccountId;

  if (!resolvedBranchId || !code || !eta) {
    return res.status(400).json({ message: "clientId, code and eta are required" });
  }

  const clientBranch = await loadClientBranch(resolvedBranchId);
  if (!clientBranch) {
    return res.status(404).json({ message: "Not found" });
  }
  if (requestedBranchId && requestedAccountId && requestedAccountId !== clientBranch.accountId) {
    return res.status(400).json({ message: "clientId must match the selected clientBranchId" });
  }

  const ownerSellerId = clientBranch.sellerId;
  const isSeller = req.user!.role === "seller";

  if (isSeller && (!ownerSellerId || ownerSellerId !== req.user!.uid)) {
    return res.status(404).json({ message: "Not found" });
  }

  const requestedSellerId =
    typeof sellerId === "string" && sellerId.trim().length > 0 ? sellerId.trim() : null;
  const resolvedSellerId = isSeller ? req.user!.uid : ownerSellerId ?? requestedSellerId;

  const doc = await collection.add({
    clientId: resolvedBranchId,
    clientBranchId: resolvedBranchId,
    clientAccountId: clientBranch.accountId,
    clientBranchName: clientBranch.branchName,
    ...(resolvedSellerId ? { sellerId: resolvedSellerId } : {}),
    code,
    description: description ?? "",
    eta,
    status: status ?? "Em transito",
    photos: Array.isArray(photos) ? photos : [],
    documents: Array.isArray(documents) ? documents : [],
    issueReports: [],
    issueDescription: "",
    issuePhotos: [],
    createdAt: new Date().toISOString(),
  });

  res.status(201).json({ id: doc.id });
});

router.patch(
  "/shipments/:id",
  requireAuth,
  requireRole(["admin", "seller", "client"]),
  async (req, res) => {
    const { id } = req.params;
  const {
      status,
      issueDescription,
      issuePhotos,
      confirmedAt,
      clientId,
      clientBranchId,
      code,
      eta,
      description,
      photos,
      documents,
      sellerId: bodySellerId,
    } = req.body ?? {};

    const requestedAccountId = readString(clientId);
    const requestedBranchId = readString(clientBranchId);
    const nextClientId = requestedBranchId || requestedAccountId;

    if (req.user?.role === "client") {
      const scope = await ensureClientBranchScope(req);
      if (!scope.ok) {
        return res.status(scope.status).json({ message: scope.message });
      }

      const existing = await collection.doc(id).get();
      if (!existing.exists) {
        return res.status(404).json({ message: "Not found" });
      }
      const data = existing.data() as Record<string, any>;
      const shipmentBranchId = resolveShipmentBranchId(data);
      if (!shipmentBranchId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      if (shipmentBranchId !== scope.branchId) {
        return res.status(403).json({ message: "Forbidden" });
      }

      await collection.doc(id).set(
        {
          ...(status && { status }),
          ...(issueDescription && { issueDescription }),
          ...(Array.isArray(issuePhotos) && { issuePhotos }),
          ...(confirmedAt && { confirmedAt }),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );

      return res.json({ id });
    }

    const isSeller = req.user?.role === "seller";
    const isAdmin = req.user?.role === "admin";

    const docRef = collection.doc(id);
    const existing = await docRef.get();
    if (!existing.exists) {
      return res.status(404).json({ message: "Not found" });
    }

    const data = existing.data() as Record<string, any>;
    const existingSellerId = getSellerId(data?.sellerId);

    if (isSeller && existingSellerId && existingSellerId !== req.user!.uid) {
      return res.status(404).json({ message: "Not found" });
    }

    if (isSeller && !existingSellerId) {
      const existingBranchId = resolveShipmentBranchId(data);
      const branch = existingBranchId ? await loadClientBranch(existingBranchId) : null;
      const ownerSellerId = branch?.sellerId;
      if (!ownerSellerId || ownerSellerId !== req.user!.uid) {
        return res.status(404).json({ message: "Not found" });
      }
    }

    let nextOwnerSellerId: string | null = null;
    let nextClientAccountId: string | null = null;
    let nextClientBranchName: string | null = null;
    if (nextClientId) {
      const branch = await loadClientBranch(nextClientId);
      if (!branch) {
        return res.status(404).json({ message: "Not found" });
      }
      if (requestedBranchId && requestedAccountId && requestedAccountId !== branch.accountId) {
        return res.status(400).json({ message: "clientId must match the selected clientBranchId" });
      }

      if (isSeller && (!branch.sellerId || branch.sellerId !== req.user!.uid)) {
        return res.status(404).json({ message: "Not found" });
      }

      nextOwnerSellerId = branch.sellerId;
      nextClientAccountId = branch.accountId;
      nextClientBranchName = branch.branchName;
    }

    const requestedSellerId =
      typeof bodySellerId === "string" && bodySellerId.trim().length > 0
        ? bodySellerId.trim()
        : null;
    const resolvedSellerId = isSeller
      ? req.user!.uid
      : isAdmin
      ? nextOwnerSellerId ?? requestedSellerId ?? existingSellerId ?? null
      : null;

    await docRef.set(
      {
        ...(nextClientId && {
          clientId: nextClientId,
          clientBranchId: nextClientId,
          ...(nextClientAccountId && { clientAccountId: nextClientAccountId }),
          ...(nextClientBranchName && { clientBranchName: nextClientBranchName }),
        }),
        ...(code && { code }),
        ...(eta && { eta }),
        ...(status && { status }),
        ...(description && { description }),
        ...(Array.isArray(photos) && { photos }),
        ...(Array.isArray(documents) && { documents }),
        ...(resolvedSellerId ? { sellerId: resolvedSellerId } : {}),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    return res.json({ id });
  }
);

router.post(
  "/shipments/:id/issues",
  requireAuth,
  requireRole(["client"]),
  async (req, res) => {
    const { id } = req.params;
    const description = readString(req.body?.description);
    const photos = Array.isArray(req.body?.photos)
      ? req.body.photos.map((item: unknown) => readString(item)).filter(Boolean)
      : [];

    if (!description && photos.length === 0) {
      return res.status(400).json({ message: "description or photos are required" });
    }

    const context = await getShipmentAccessContext(id);
    if (!context) {
      return res.status(404).json({ message: "Not found" });
    }
    const scope = await ensureClientBranchScope(req);
    if (!scope.ok) {
      return res.status(scope.status).json({ message: scope.message });
    }
    if (!canClientAccessShipment(context, req.user!.uid, scope.branchId)) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const now = new Date().toISOString();
    const existingReports = normalizeIssueReports(context.data);
    const issueReport: ShipmentIssueReport = {
      id: createIssueId(),
      description: description || "Problema reportado",
      photos,
      createdAt: now,
      updatedAt: now,
      createdBy: req.user!.uid,
      resolved: false,
    };

    const issueReports = [issueReport, ...existingReports];
    const issueSummary = summarizeIssueState(issueReports);

    await context.docRef.set(
      {
        issueReports,
        issueDescription: issueSummary.issueDescription,
        issuePhotos: issueSummary.issuePhotos,
        status: "Problema reportado",
        updatedAt: now,
      },
      { merge: true }
    );

    return res.status(201).json({ id, item: issueReport });
  }
);

router.patch(
  "/shipments/:id/issues/:issueId",
  requireAuth,
  requireRole(["admin", "seller", "client"]),
  async (req, res) => {
    const { id, issueId } = req.params;
    const context = await getShipmentAccessContext(id);
    if (!context) {
      return res.status(404).json({ message: "Not found" });
    }

    const role = req.user!.role;
    const isClient = role === "client";
    const isSeller = role === "seller";
    const isAdmin = role === "admin";

    let clientScopedBranchId = "";
    if (isClient) {
      const scope = await ensureClientBranchScope(req);
      if (!scope.ok) {
        return res.status(scope.status).json({ message: scope.message });
      }
      clientScopedBranchId = scope.branchId;
      if (!canClientAccessShipment(context, req.user!.uid, clientScopedBranchId)) {
        return res.status(403).json({ message: "Forbidden" });
      }
    }
    if (isSeller && !canSellerAccessShipment(context, req.user!.uid)) {
      return res.status(404).json({ message: "Not found" });
    }

    const issueReports = normalizeIssueReports(context.data);
    const reportIndex = issueReports.findIndex((item) => item.id === issueId);
    if (reportIndex < 0) {
      return res.status(404).json({ message: "Not found" });
    }

    const current = issueReports[reportIndex];
    const now = new Date().toISOString();
    let next: ShipmentIssueReport = { ...current };

    if (isClient) {
      const canEdit =
        !current.createdBy ||
        current.createdBy === req.user!.uid ||
        readString(context.data?.clientAccountId) === req.user!.uid;
      if (!canEdit) {
        return res.status(403).json({ message: "Forbidden" });
      }

      const hasDescription = typeof req.body?.description === "string";
      const hasPhotos = Array.isArray(req.body?.photos);
      if (!hasDescription && !hasPhotos) {
        return res.status(400).json({ message: "description or photos are required" });
      }

      const nextDescription = hasDescription ? readString(req.body?.description) : current.description;
      const nextPhotos = hasPhotos
        ? req.body.photos.map((item: unknown) => readString(item)).filter(Boolean)
        : current.photos;

      if (!nextDescription && nextPhotos.length === 0) {
        return res.status(400).json({ message: "description or photos are required" });
      }

      next = {
        ...current,
        description: nextDescription || "Problema reportado",
        photos: nextPhotos,
        updatedAt: now,
      };
    } else if (isSeller || isAdmin) {
      const hasResolved = typeof req.body?.resolved === "boolean";
      const hasResolutionNote = typeof req.body?.resolutionNote === "string";
      if (!hasResolved && !hasResolutionNote) {
        return res.status(400).json({ message: "resolved or resolutionNote is required" });
      }

      const resolved = hasResolved ? Boolean(req.body?.resolved) : current.resolved;
      const resolutionNote = hasResolutionNote ? readString(req.body?.resolutionNote) : "";

      next = {
        ...current,
        resolved,
        updatedAt: now,
      };

      if (hasResolved) {
        if (resolved) {
          next.resolvedAt = now;
          next.resolvedBy = req.user!.uid;
        } else {
          delete next.resolvedAt;
          delete next.resolvedBy;
        }
      }

      if (hasResolutionNote) {
        if (resolutionNote) {
          next.resolutionNote = resolutionNote;
        } else {
          delete next.resolutionNote;
        }
      }
    }

    issueReports[reportIndex] = next;
    const issueSummary = summarizeIssueState(issueReports);

    await context.docRef.set(
      {
        issueReports,
        issueDescription: issueSummary.issueDescription,
        issuePhotos: issueSummary.issuePhotos,
        ...(next.resolved ? {} : { status: "Problema reportado" }),
        updatedAt: now,
      },
      { merge: true }
    );

    return res.json({ id, item: next });
  }
);

router.delete(
  "/shipments/:id/issues/:issueId",
  requireAuth,
  requireRole(["client"]),
  async (req, res) => {
    const { id, issueId } = req.params;
    const context = await getShipmentAccessContext(id);
    if (!context) {
      return res.status(404).json({ message: "Not found" });
    }
    const scope = await ensureClientBranchScope(req);
    if (!scope.ok) {
      return res.status(scope.status).json({ message: scope.message });
    }
    if (!canClientAccessShipment(context, req.user!.uid, scope.branchId)) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const issueReports = normalizeIssueReports(context.data);
    const reportIndex = issueReports.findIndex((item) => item.id === issueId);
    if (reportIndex < 0) {
      return res.status(404).json({ message: "Not found" });
    }

    const current = issueReports[reportIndex];
    const canDelete =
      !current.createdBy ||
      current.createdBy === req.user!.uid ||
      readString(context.data?.clientAccountId) === req.user!.uid;
    if (!canDelete) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const nextReports = issueReports.filter((item) => item.id !== issueId);
    const issueSummary = summarizeIssueState(nextReports);
    const now = new Date().toISOString();

    await context.docRef.set(
      {
        issueReports: nextReports,
        issueDescription: issueSummary.issueDescription,
        issuePhotos: issueSummary.issuePhotos,
        updatedAt: now,
      },
      { merge: true }
    );

    return res.status(204).send();
  }
);

router.delete(
  "/shipments/:id",
  requireAuth,
  requireRole(["admin", "seller"]),
  async (req, res) => {
    const { id } = req.params;
    const docRef = collection.doc(id);
    const existing = await docRef.get();
    if (!existing.exists) {
      return res.status(404).json({ message: "Not found" });
    }

    if (req.user?.role === "seller") {
      const data = existing.data() as Record<string, any>;
      const existingSellerId = getSellerId(data?.sellerId);
      if (existingSellerId && existingSellerId !== req.user!.uid) {
        return res.status(404).json({ message: "Not found" });
      }

      if (!existingSellerId) {
        const existingBranchId = resolveShipmentBranchId(data);
        const branch = existingBranchId ? await loadClientBranch(existingBranchId) : null;
        const ownerSellerId = branch?.sellerId;
        if (!ownerSellerId || ownerSellerId !== req.user!.uid) {
          return res.status(404).json({ message: "Not found" });
        }
      }
    }

    await docRef.delete();
    res.status(204).send();
  }
);

export default router;
