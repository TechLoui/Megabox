import type { Request } from "express";

const normalizeBaseUrl = (value: string) => value.trim().replace(/\/+$/, "");

const firstForwardedValue = (value: string | undefined) =>
  value?.split(",")[0]?.trim() ?? "";

const hostFromUrl = (value: string) => {
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return "";
  }
};

const dedupeBaseUrls = (baseUrls: string[]) =>
  Array.from(new Set(baseUrls.map((baseUrl) => normalizeBaseUrl(baseUrl)).filter(Boolean)));

export const resolveRequestOrigin = (
  req: Pick<Request, "protocol" | "get">,
) => {
  const forwardedProto = firstForwardedValue(req.get("x-forwarded-proto"));
  const forwardedHost = firstForwardedValue(req.get("x-forwarded-host"));
  const host = forwardedHost || firstForwardedValue(req.get("host"));
  if (!host) return "";

  const protocol = forwardedProto || req.protocol || "https";
  return normalizeBaseUrl(`${protocol}://${host}`);
};

export const resolvePublicBaseUrls = (
  configuredBaseUrls: string[],
  req: Pick<Request, "protocol" | "get">,
) => {
  const normalizedConfigured = dedupeBaseUrls(configuredBaseUrls);
  const requestOrigin = resolveRequestOrigin(req);

  if (normalizedConfigured.length === 0) {
    return requestOrigin ? [requestOrigin] : [];
  }

  const requestHost = hostFromUrl(requestOrigin);
  if (!requestHost) {
    return normalizedConfigured;
  }

  const preferred = normalizedConfigured.find(
    (baseUrl) => hostFromUrl(baseUrl) === requestHost,
  );

  if (!preferred) {
    return normalizedConfigured;
  }

  return [preferred, ...normalizedConfigured.filter((baseUrl) => baseUrl !== preferred)];
};

export const buildAbsoluteUrl = (baseUrl: string, pathname: string) => {
  const normalizedPathname = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${normalizeBaseUrl(baseUrl)}${normalizedPathname}`;
};

