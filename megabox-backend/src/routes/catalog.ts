import { Router } from "express";
import { firestore } from "../config/firebase";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();
const collection = firestore.collection("catalog");

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const buildKeywords = (value: string) => {
  const tokens = value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  return Array.from(new Set(tokens));
};

const applyFilters = (
  query: FirebaseFirestore.Query,
  filters: {
    type?: string;
    category?: string;
    status?: string;
    search?: string;
  }
) => {
  let next = query;
  if (filters.type) next = next.where("type", "==", filters.type);
  if (filters.category) next = next.where("category", "==", filters.category);
  if (filters.status) next = next.where("status", "==", filters.status);
  if (filters.search) {
    const searchTerm = filters.search.toLowerCase();
    next = next
      .where("nameLower", ">=", searchTerm)
      .where("nameLower", "<=", `${searchTerm}\uf8ff`)
      .orderBy("nameLower");
  }
  return next;
};

router.get("/catalog", async (req, res) => {
  const { type, category, status, search, sort, limit } = req.query as {
    type?: string;
    category?: string;
    status?: string;
    search?: string;
    sort?: string;
    limit?: string;
  };

  let query = collection as FirebaseFirestore.Query;
  query = applyFilters(query, { type, category, status, search });

  const safeLimit = Math.min(Number(limit ?? 100), 200);

  if (!search) {
    query = query.orderBy(sort === "name" ? "nameLower" : "createdAt", "desc");
  }

  const snapshot = await query.limit(safeLimit).get();
  const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  res.json({ items });
});

router.post("/catalog/search", async (req, res) => {
  const { filters, sort, limit } = req.body ?? {};
  const queryFilters = {
    type: filters?.type,
    category: filters?.category,
    status: filters?.status,
    search: filters?.search,
  };

  let query = collection as FirebaseFirestore.Query;
  query = applyFilters(query, queryFilters);

  const safeLimit = Math.min(Number(limit ?? 100), 200);

  if (!queryFilters.search) {
    query = query.orderBy(sort === "name" ? "nameLower" : "createdAt", "desc");
  }

  const snapshot = await query.limit(safeLimit).get();
  const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  res.json({ items });
});

router.post("/catalog", requireAuth, requireRole(["admin"]), async (req, res) => {
  const { name, type, category, description, images, status } = req.body ?? {};
  if (!name || !type) {
    return res.status(400).json({ message: "name and type are required" });
  }

  const nameLower = name.toLowerCase();
  const keywords = buildKeywords(`${name} ${category ?? ""}`);

  const doc = await collection.add({
    name,
    type,
    category: category ?? "",
    description: description ?? "",
    images: Array.isArray(images) ? images : [],
    nameLower,
    slug: slugify(name),
    keywords,
    status: status ?? "active",
    createdAt: new Date().toISOString(),
  });

  res.status(201).json({ id: doc.id });
});

router.get("/catalog/:id", async (req, res) => {
  const { id } = req.params;
  const doc = await collection.doc(id).get();
  if (!doc.exists) {
    return res.status(404).json({ message: "Not found" });
  }
  res.json({ id: doc.id, ...doc.data() });
});

router.patch(
  "/catalog/:id",
  requireAuth,
  requireRole(["admin"]),
  async (req, res) => {
    const { id } = req.params;
    const { name, type, category, description, images, status } = req.body ?? {};

    const updates: Record<string, unknown> = {};
    if (name) {
      updates.name = name;
      updates.nameLower = name.toLowerCase();
      updates.slug = slugify(name);
      updates.keywords = buildKeywords(`${name} ${category ?? ""}`);
    }

    await collection.doc(id).set(
      {
        ...(type && { type }),
        ...(category && { category }),
        ...(description && { description }),
        ...(Array.isArray(images) && { images }),
        ...(status && { status }),
        ...updates,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    res.json({ id });
  }
);

router.delete(
  "/catalog/:id",
  requireAuth,
  requireRole(["admin"]),
  async (req, res) => {
    const { id } = req.params;
    await collection.doc(id).delete();
    res.status(204).send();
  }
);

export default router;
