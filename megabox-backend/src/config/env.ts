import dotenv from "dotenv";

dotenv.config();

const requireEnv = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing environment variable: ${key}`);
  }
  return value;
};

const normalizePrivateKey = (raw: string) => {
  // Railway UI sometimes ends up with quotes or commas when pasting JSON snippets.
  // Try to extract the PEM block and normalize \n sequences into real newlines.
  let value = raw.trim();

  const beginMarker = "-----BEGIN PRIVATE KEY-----";
  const endMarker = "-----END PRIVATE KEY-----";

  const beginIdx = value.indexOf(beginMarker);
  if (beginIdx >= 0) {
    value = value.slice(beginIdx);
  }

  const endIdx = value.indexOf(endMarker);
  if (endIdx >= 0) {
    value = value.slice(0, endIdx + endMarker.length);
  }

  value = value.replace(/\\n/g, "\n").trim();

  // Ensure trailing newline for PEM parsers.
  if (!value.endsWith("\n")) {
    value += "\n";
  }

  return value;
};

const parseCsv = (value: string | undefined) =>
  (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const parseBoolean = (value: string | undefined, fallback: boolean) => {
  if (value === undefined) return fallback;
  const normalized = value.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return fallback;
};

const inviteBaseUrls = Array.from(
  new Set(
    parseCsv(process.env.INVITE_BASE_URLS ?? process.env.INVITE_BASE_URL).map((baseUrl) =>
      baseUrl.replace(/\/+$/, ""),
    ),
  ),
);

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 8080),
  corsOrigin: process.env.CORS_ORIGIN ?? "*",
  firestorePreferRest: parseBoolean(
    process.env.FIRESTORE_PREFER_REST,
    (process.env.NODE_ENV ?? "development") === "production",
  ),
  inviteBaseUrl: inviteBaseUrls[0] ?? "",
  inviteBaseUrls,
  firebase: {
    projectId: requireEnv("FIREBASE_PROJECT_ID"),
    clientEmail: requireEnv("FIREBASE_CLIENT_EMAIL"),
    privateKey: normalizePrivateKey(requireEnv("FIREBASE_PRIVATE_KEY")),
    storageBucket: requireEnv("FIREBASE_STORAGE_BUCKET"),
  },
};
