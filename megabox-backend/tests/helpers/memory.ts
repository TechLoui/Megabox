import { BubbleContext, BubblePrincipal } from "../../src/integrations/bubble/contracts";

const copy = <T>(value: T): T => structuredClone(value);
const field = (data: any, name: string) => name.split(".").reduce((result, key) => result?.[key], data);
class Snapshot {
  id: string; exists: boolean;
  constructor(public ref: Ref, private value: any) { this.id = ref.id; this.exists = value !== undefined; }
  data() { return this.exists ? copy(this.value) : undefined; }
}
class Ref {
  id: string;
  constructor(public store: MemoryFirestore, public path: string) { this.id = path.split("/").at(-1)!; }
  async get() { return new Snapshot(this, this.store.rows.get(this.path)); }
  async set(data: any, options?: any) { this.store.write(this.path, data, !!options?.merge); }
  async create(data: any) { if (this.store.rows.has(this.path)) throw Object.assign(new Error("ALREADY_EXISTS"), { code: 6 }); this.store.write(this.path, data, false); }
  async update(data: any) { if (!this.store.rows.has(this.path)) throw Object.assign(new Error("NOT_FOUND"), { code: 5 }); this.store.write(this.path, data, true); }
  async delete() { this.store.rows.delete(this.path); }
  collection(name: string) { return this.store.collection(this.path + "/" + name); }
}
class Query {
  constructor(public store: MemoryFirestore, public path: string, private filters: any[] = [], private cap = Infinity) {}
  where(name: string, op: string, value: any) { return new Query(this.store, this.path, [...this.filters, [name, op, value]], this.cap); }
  limit(value: number) { return new Query(this.store, this.path, this.filters, value); }
  doc(id: string) { return this.store.doc(this.path + "/" + id); }
  orderBy(_field: string, _direction?: string) { return this; }
  async get() {
    const docs = [...this.store.rows.entries()].filter(([path, data]) => {
      if (!path.startsWith(this.path + "/") || path.slice(this.path.length + 1).includes("/")) return false;
      return this.filters.every(([name, op, expected]) => {
        const actual = field(data, name);
        return op === "==" ? actual === expected : op === "in" ? expected.includes(actual) : op === "array-contains" ? Array.isArray(actual) && actual.includes(expected) : false;
      });
    }).slice(0, this.cap).map(([path, data]) => new Snapshot(this.store.doc(path), data));
    return { docs, size: docs.length, empty: docs.length === 0, forEach: (callback: any) => docs.forEach(callback) };
  }
}
export class MemoryFirestore {
  rows = new Map<string, any>(); private tail: Promise<any> = Promise.resolve();
  constructor(seed: Record<string, any> = {}) { for (const [key, value] of Object.entries(seed)) this.rows.set(key, copy(value)); }
  doc(path: string) { if (!path || path.split("/").length % 2 !== 0) throw new Error("Invalid document path"); return new Ref(this, path); }
  collection(path: string) { return new Query(this, path); }
  write(path: string, value: any, merge: boolean) { this.rows.set(path, copy(merge ? { ...(this.rows.get(path) || {}), ...value } : value)); }
  async runTransaction<T>(callback: (transaction: any) => Promise<T>): Promise<T> {
    const operation = this.tail.then(async () => {
      const writes: any[] = []; let writing = false;
      const transaction: any = {
        get: async (reference: any) => { if (writing) throw new Error("Firestore transactions require all reads before writes"); return reference.get(); },
        getAll: async (...references: any[]) => { if (writing) throw new Error("Firestore transactions require all reads before writes"); return Promise.all(references.map(ref => ref.get())); },
      };
      for (const method of ["set", "create", "update", "delete"]) transaction[method] = (reference: Ref, data?: any, options?: any) => { writing = true; writes.push([method, reference.path, data, options]); return transaction; };
      const result = await callback(transaction);
      for (const [method, path] of writes) {
        if (method === "create" && this.rows.has(path)) throw Object.assign(new Error("ALREADY_EXISTS"), { code: 6 });
        if (method === "update" && !this.rows.has(path)) throw Object.assign(new Error("NOT_FOUND"), { code: 5 });
      }
      for (const [method, path, data, options] of writes) method === "delete" ? this.rows.delete(path) : this.write(path, data, method === "update" || !!options?.merge);
      return result;
    });
    this.tail = operation.catch(() => undefined); return operation;
  }
}
export class MemoryAuth {
  users = new Map<string, any>(); calls: string[] = []; failAt = "";
  private failure(stage: string) { this.calls.push(stage); if (this.failAt === stage) throw Object.assign(new Error("Synthetic provider failure"), { code: "auth/internal-error" }); }
  async getUser(uid: string) { this.failure("getUser"); const user = this.users.get(uid); if (!user) throw Object.assign(new Error("Not found"), { code: "auth/user-not-found" }); return copy(user); }
  async getUserByEmail(email: string) { this.failure("getUserByEmail"); const user = [...this.users.values()].find(value => value.email === email); if (!user) throw Object.assign(new Error("Not found"), { code: "auth/user-not-found" }); return copy(user); }
  async createUser(data: any) { this.failure("createUser"); if (this.users.has(data.uid)) throw Object.assign(new Error("Exists"), { code: "auth/uid-already-exists" }); if ([...this.users.values()].some(value => value.email === data.email)) throw Object.assign(new Error("Exists"), { code: "auth/email-already-exists" }); const user = { ...data, customClaims: {} }; this.users.set(data.uid, user); return copy(user); }
  async setCustomUserClaims(uid: string, claims: any) { this.failure("setCustomUserClaims"); const user = this.users.get(uid); if (!user) throw Object.assign(new Error("Not found"), { code: "auth/user-not-found" }); user.customClaims = copy(claims); }
  async generatePasswordResetLink(email: string, _options?: any) { this.failure("generatePasswordResetLink"); return "https://auth.example.test/setup?email=" + encodeURIComponent(email); }
}
export class MemoryBucket {
  name = "fictional-test-bucket"; objects = new Map<string, { bytes: Buffer; metadata: any }>(); saves = 0; failAt = "";
  file(path: string) { const self = this; return {
    async save(bytes: Buffer, options: any) { self.saves++; if (self.failAt === "save") throw Object.assign(new Error("Synthetic storage failure"), { code: 503 }); if (self.objects.has(path) && options?.preconditionOpts?.ifGenerationMatch === 0) throw Object.assign(new Error("Exists"), { code: 412 }); self.objects.set(path, { bytes: Buffer.from(bytes), metadata: { ...(options?.metadata || {}), size: String(bytes.length), generation: "1" } }); },
    async getMetadata() { const object = self.objects.get(path); if (!object) throw Object.assign(new Error("Not found"), { code: 404 }); return [copy(object.metadata)]; },
    async exists() { return [self.objects.has(path)]; },
    async download() { const object = self.objects.get(path); if (!object) throw Object.assign(new Error("Not found"), { code: 404 }); return [Buffer.from(object.bytes)]; },
  }; }
}
export function fakeContext(overrides: Partial<BubbleContext> = {}): BubbleContext {
  const principal: BubblePrincipal = { keyId: "fixture-test", integrationId: "bubble-fixture", environment: "test", capabilities: ["clients:create", "clients:read", "branches:create", "users:create", "shipments:write", "shipments:read", "documents:write"], accountIds: [], sellerId: null };
  return { db: new MemoryFirestore(), auth: new MemoryAuth(), bucket: new MemoryBucket(), principal, portalBaseUrl: "https://portal.example.test", operationId: "op-fixture", now: () => "2026-11-27T12:00:00.000Z", ...overrides };
}
