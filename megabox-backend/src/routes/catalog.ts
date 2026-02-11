import { Router } from "express";
import { firestore, storage } from "../config/firebase";
import { requireAuth, requireRole } from "../middleware/auth";

const router = Router();
const collection = firestore.collection("catalog");
const resolveImageUrls = async (images: unknown) => {
  if (!Array.isArray(images)) return [] as string[];
  const paths = images.filter((item): item is string => typeof item === "string").slice(0, 3);
  if (!paths.length) return [] as string[];
  try {
    const signed = await Promise.all(
      paths.map((path) =>
        storage
          .file(path)
          .getSignedUrl({
            version: "v4",
            action: "read",
            expires: Date.now() + 60 * 60 * 1000,
          })
          .then(([url]) => url)
      )
    );
    return signed;
  } catch {
    return [] as string[];
  }
};

const mapCatalogItem = async (doc: FirebaseFirestore.QueryDocumentSnapshot) => {
  const data = doc.data();
  const imageUrls = await resolveImageUrls(data.images);
  return { id: doc.id, ...data, imageUrls };
};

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

const normalizeMaterials = (value: unknown) => {
  if (Array.isArray(value)) {
    return value
      .map((item) => String(item).trim())
      .filter(Boolean);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [] as string[];
};

const buildSearchHaystack = (data: Record<string, any>) => {
  const materials = Array.isArray(data.materials) ? data.materials.join(" ") : "";
  const keywords = Array.isArray(data.keywords) ? data.keywords.join(" ") : "";
  return [
    data.name,
    data.description,
    data.category,
    data.type,
    materials,
    keywords,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
};

const docSortValue = (
  doc: FirebaseFirestore.QueryDocumentSnapshot,
  key: "name" | "createdAt"
) => {
  const data = doc.data() as any;
  if (key === "name") {
    return String(data?.nameLower ?? data?.name ?? "").toLowerCase();
  }
  return Date.parse(String(data?.createdAt ?? "")) || 0;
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

  const safeLimit = Math.min(Number(limit ?? 100), 200);
  const queryFilters = { type, category, status, search };

  try {
    let query = collection as FirebaseFirestore.Query;
    query = applyFilters(query, queryFilters);

    if (!search) {
      query = query.orderBy(
        sort === "name" ? "nameLower" : "createdAt",
        sort === "name" ? "asc" : "desc"
      );
    }

    const snapshot = await query.limit(safeLimit).get();
    const items = await Promise.all(snapshot.docs.map(mapCatalogItem));
    return res.json({ items });
  } catch (error: any) {
    const message = typeof error?.message === "string" ? error.message : "";
    console.warn("[catalog] query failed, using fallback:", message || error);

    try {
      // Fallback to a simple query to avoid hard failures when composite indexes are missing.
      const snapshot = await collection.orderBy("createdAt", "desc").limit(200).get();
      const docs = snapshot.docs
        .filter((doc) => {
          const data = doc.data() as any;
          if (type && data?.type !== type) return false;
          if (category && data?.category !== category) return false;
          if (status && data?.status !== status) return false;
          if (search) {
            const haystack = buildSearchHaystack(data);
            const needle = String(search).toLowerCase();
            return haystack.includes(needle);
          }
          return true;
        })
        .sort((a, b) => {
          const key: "name" | "createdAt" = search || sort === "name" ? "name" : "createdAt";
          const av = docSortValue(a, key);
          const bv = docSortValue(b, key);
          if (key === "name") return String(av).localeCompare(String(bv));
          return Number(bv) - Number(av);
        })
        .slice(0, safeLimit);

      const items = await Promise.all(docs.map(mapCatalogItem));
      return res.json({ items });
    } catch (fallbackError: any) {
      const fallbackMessage =
        typeof fallbackError?.message === "string" ? fallbackError.message : "";
      console.error("[catalog] fallback failed:", fallbackError);
      return res.status(500).json({
        message: "Failed to load catalog",
        ...(fallbackMessage ? { details: fallbackMessage } : {}),
      });
    }
  }
});

router.post("/catalog/search", async (req, res) => {
  const { filters, sort, limit } = req.body ?? {};
  const queryFilters = {
    type: filters?.type,
    category: filters?.category,
    status: filters?.status,
    search: filters?.search,
  };

  const safeLimit = Math.min(Number(limit ?? 100), 200);

  try {
    let query = collection as FirebaseFirestore.Query;
    query = applyFilters(query, queryFilters);

    if (!queryFilters.search) {
      query = query.orderBy(
        sort === "name" ? "nameLower" : "createdAt",
        sort === "name" ? "asc" : "desc"
      );
    }

    const snapshot = await query.limit(safeLimit).get();
    const items = await Promise.all(snapshot.docs.map(mapCatalogItem));
    return res.json({ items });
  } catch (error: any) {
    const message = typeof error?.message === "string" ? error.message : "";
    console.warn("[catalog/search] query failed, using fallback:", message || error);

    try {
      const snapshot = await collection.orderBy("createdAt", "desc").limit(200).get();
      const docs = snapshot.docs
        .filter((doc) => {
          const data = doc.data() as any;
          if (queryFilters.type && data?.type !== queryFilters.type) return false;
          if (queryFilters.category && data?.category !== queryFilters.category) return false;
          if (queryFilters.status && data?.status !== queryFilters.status) return false;
          if (queryFilters.search) {
            const haystack = buildSearchHaystack(data);
            const needle = String(queryFilters.search).toLowerCase();
            return haystack.includes(needle);
          }
          return true;
        })
        .sort((a, b) => {
          const key: "name" | "createdAt" =
            queryFilters.search || sort === "name" ? "name" : "createdAt";
          const av = docSortValue(a, key);
          const bv = docSortValue(b, key);
          if (key === "name") return String(av).localeCompare(String(bv));
          return Number(bv) - Number(av);
        })
        .slice(0, safeLimit);

      const items = await Promise.all(docs.map(mapCatalogItem));
      return res.json({ items });
    } catch (fallbackError: any) {
      const fallbackMessage =
        typeof fallbackError?.message === "string" ? fallbackError.message : "";
      console.error("[catalog/search] fallback failed:", fallbackError);
      return res.status(500).json({
        message: "Failed to load catalog",
        ...(fallbackMessage ? { details: fallbackMessage } : {}),
      });
    }
  }
});

router.post("/catalog", requireAuth, requireRole(["seller"]), async (req, res) => {
  const { name, type, category, description, images, status, price, materials } =
    req.body ?? {};
  if (!name || !type) {
    return res.status(400).json({ message: "name and type are required" });
  }

  const nameLower = name.toLowerCase();
  const materialList = normalizeMaterials(materials);
  const keywords = buildKeywords(`${name} ${category ?? ""} ${materialList.join(" ")}`);
  const parsedPrice =
    typeof price === "number" ? price : price ? Number(price) : undefined;
  const safePrice = Number.isFinite(parsedPrice ?? NaN) ? parsedPrice : undefined;

  const doc = await collection.add({
    name,
    type,
    category: category ?? "",
    description: description ?? "",
    images: Array.isArray(images) ? images : [],
    materials: materialList,
    nameLower,
    slug: slugify(name),
    keywords,
    status: status ?? "Ativo",
    ...(safePrice !== undefined && { price: safePrice }),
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
  requireRole(["seller"]),
  async (req, res) => {
    const { id } = req.params;
    const {
      name,
      type,
      category,
      description,
      images,
      status,
      price,
      materials,
    } = req.body ?? {};

    const updates: Record<string, unknown> = {};
    if (name) {
      updates.name = name;
      updates.nameLower = name.toLowerCase();
      updates.slug = slugify(name);
      updates.keywords = buildKeywords(`${name} ${category ?? ""}`);
    }
    const parsedPrice =
      typeof price === "number" ? price : price ? Number(price) : undefined;
    const safePrice = Number.isFinite(parsedPrice ?? NaN) ? parsedPrice : undefined;
    const materialList =
      typeof materials === "undefined" ? undefined : normalizeMaterials(materials);

    await collection.doc(id).set(
      {
        ...(type && { type }),
        ...(category && { category }),
        ...(description && { description }),
        ...(Array.isArray(images) && { images }),
        ...(materialList && { materials: materialList }),
        ...(status && { status }),
        ...(safePrice !== undefined && { price: safePrice }),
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
  requireRole(["seller"]),
  async (req, res) => {
    const { id } = req.params;
    await collection.doc(id).delete();
    res.status(204).send();
  }
);

export default router;
