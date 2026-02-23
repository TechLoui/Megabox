"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";

type Client = {
  id: string;
  accountId?: string;
  branchName?: string;
  isMainBranch?: boolean;
  responsavel?: string;
  razaoSocial?: string;
  cnpj?: string;
  endereco?: string;
  telefone?: string;
  email?: string;
  status?: string;
  notes?: string;
  updatedAt?: string;
  createdAt?: string;
  name?: string;
  company?: string;
  phone?: string;
  city?: string;
  sellerId?: string;
};

type ShipmentIssueReport = {
  id: string;
  description: string;
  photos: string[];
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
  resolved?: boolean;
  resolvedAt?: string;
  resolvedBy?: string;
  resolutionNote?: string;
};

type Shipment = {
  id: string;
  code: string;
  clientId?: string;
  sellerId?: string;
  eta?: string;
  status?: string;
  description?: string;
  photos?: string[];
  issueReports?: ShipmentIssueReport[];
  issueDescription?: string;
  issuePhotos?: string[];
  issueUnresolvedCount?: number;
  documents?: ShipmentDocument[];
  createdAt?: string;
  updatedAt?: string;
};

type ShipmentDocument = {
  name: string;
  path: string;
  contentType?: string;
  size?: number;
  uploadedAt?: string;
};

type DocumentItem = {
  id: string;
  name: string;
  type?: string;
  description?: string;
  url?: string;
  storagePath?: string;
  clientId?: string;
  createdAt?: string;
};

type InviteItem = {
  id: string;
  token?: string;
  link?: string | null;
  links?: string[];
  status?: string;
  createdAt?: string;
  expiresAt?: string;
  openedAt?: string | null;
  usedAt?: string;
  createdBy?: string | null;
  usedBy?: string | null;
};

type UserRole = "admin" | "seller" | "client" | "unknown";

type ManagedUser = {
  uid: string;
  email: string;
  displayName?: string;
  role?: UserRole;
  disabled?: boolean;
  createdAt?: string;
  lastSignInAt?: string;
};

type SellerProfile = {
  uid: string;
  email: string;
  createdAt?: string;
};

type CatalogItem = {
  id: string;
  name: string;
  type?: string;
  category?: string;
  status?: string;
  price?: number;
  description?: string;
  materials?: string[];
  images?: string[];
  updatedAt?: string;
  createdAt?: string;
};

type ShipmentStatus = {
  id: string;
  name: string;
  isInitial?: boolean;
  isFinal?: boolean;
  color?: string;
};

type AnalyticsReportSeries = {
  day: string;
  pageViewsHome: number;
  pageViewsCatalog: number;
  heatClicksHome: number;
  heatClicksCatalog: number;
  siteWhatsappClicks: number;
  catalogWhatsappClicks: number;
  quoteFormSubmits: number;
  detailsOpens: number;
  photoViews: number;
};

type AnalyticsReportTotals = {
  pageViewsHome: number;
  pageViewsCatalog: number;
  heatClicksHome: number;
  heatClicksCatalog: number;
  siteWhatsappClicks: number;
  catalogWhatsappClicks: number;
  quoteFormSubmits: number;
  detailsOpens: number;
  photoViews: number;
  uniqueVisitors: number;
  uniqueSessions: number;
  avgDetailsDurationMs: number;
};

type AnalyticsReportItem = {
  itemId: string;
  itemType?: string;
  itemName?: string;
  detailsOpens: number;
  photoViews: number;
  whatsappClicks: number;
  quoteFormSubmits: number;
};

type AnalyticsReportLead = {
  id: string;
  leadType: string;
  page: string;
  device: string;
  ts: number;
  day: string;
  itemId?: string;
  itemType?: string;
  itemName?: string;
  leadName?: string;
  leadCompany?: string;
  leadPhone?: string;
  leadEmail?: string;
  leadCnpj?: string;
  leadState?: string;
  leadCity?: string;
  leadMessage?: string;
  leadAttachmentsCount?: number;
};

type AnalyticsReport = {
  days: number;
  fromDay: string;
  toDay: string;
  totals: AnalyticsReportTotals;
  series: AnalyticsReportSeries[];
  items: AnalyticsReportItem[];
  leads: AnalyticsReportLead[];
};

type HeatmapResponse = {
  page: string;
  device: string;
  days: number;
  fromDay?: string;
  toDay?: string;
  gridW: number;
  gridH: number;
  hits: number;
  max: number;
  counts: Record<string, number>;
};

type HeatmapPage =
  | "/"
  | "/catalogo"
  | "/quem-somos"
  | "/produtos-e-servicos"
  | "/paletes"
  | "/chapatex"
  | "/cadastro/cliente"
  | "/login/vendedor"
  | "/login/cliente"
  | "/login/recuperar"
  | "/login/administrador";

const statusPill: Record<string, string> = {
  "Em transito": "bg-[#730790]/10 text-[#730790]",
  "Aguardando confirmacao": "bg-[#f6b93b]/15 text-[#a46b00]",
  "Problema reportado": "bg-[#d63031]/15 text-[#b02728]",
  Entregue: "bg-[#2ecc71]/15 text-[#217a46]",
};

const normalizeStatusName = (value?: string) => value?.trim().toLowerCase() ?? "";
const formatClientLabel = (client: Client) => {
  const company =
    client.razaoSocial ||
    client.company ||
    client.responsavel ||
    client.name ||
    client.email ||
    client.id;
  const branch = client.branchName ?? "";
  const city = client.city || client.endereco || "";
  const suffix = city ? ` (${city})` : "";

  if (branch && branch.toLowerCase() !== String(company).toLowerCase()) {
    return `${company} - ${branch}${suffix}`;
  }
  return `${company}${suffix}`;
};

const PencilIcon = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    <path d="M3 17.25V21h3.75l11-11-3.75-3.75-11 11ZM20.7 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83Z" />
  </svg>
);

const TrashIcon = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    <path d="M9 3h6l1 2h4v2H4V5h4l1-2Zm1 6h2v9h-2V9Zm4 0h2v9h-2V9ZM6 9h2v9H6V9Z" />
  </svg>
);

const NavIcon = ({
  path,
  className = "",
}: {
  path: string;
  className?: string;
}) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <path d={path} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const StackedBarChart = ({
  title,
  subtitle,
  series,
  stacks,
}: {
  title: string;
  subtitle?: string;
  series: AnalyticsReportSeries[];
  stacks: Array<{
    label: string;
    color: string;
    value: (entry: AnalyticsReportSeries) => number;
  }>;
}) => {
  if (!series.length) {
    return (
      <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
        <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
          {title}
        </h2>
        {subtitle ? <p className="mt-2 text-sm text-[#5f5668]">{subtitle}</p> : null}
        <p className="mt-5 text-xs text-[#6b6275]">Nenhum dado registrado.</p>
      </div>
    );
  }

  const max = series.reduce((acc, entry) => {
    const total = stacks.reduce((sum, stack) => sum + (stack.value(entry) || 0), 0);
    return Math.max(acc, total);
  }, 0) || 1;

  return (
    <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
            {title}
          </h2>
          {subtitle ? <p className="mt-2 text-sm text-[#5f5668]">{subtitle}</p> : null}
        </div>
        <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#5f5668]">
          {series.length} dias
        </div>
      </div>

      <div className="mt-6 overflow-x-auto">
        <div
          className="grid items-end gap-2"
          style={{
            minWidth: Math.max(series.length * 22, 320),
            gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))`,
          }}
        >
          {series.map((entry) => {
            let running = 0;
            return (
              <div key={entry.day} className="flex flex-col items-center gap-2">
                <div className="relative h-28 w-full overflow-hidden rounded-2xl bg-[#730790]/6">
                  {stacks.map((stack) => {
                    const value = stack.value(entry) || 0;
                    const heightPct = (value / max) * 100;
                    const bottomPct = (running / max) * 100;
                    running += value;
                    return value ? (
                      <div
                        key={`${entry.day}-${stack.label}`}
                        className="absolute left-0 right-0"
                        style={{
                          bottom: `${bottomPct}%`,
                          height: `${heightPct}%`,
                          backgroundColor: stack.color,
                        }}
                      />
                    ) : null;
                  })}
                </div>
                <span className="text-[10px] text-[#6b6275]">{entry.day.slice(5)}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4 text-[11px] text-[#5f5668]">
        {stacks.map((stack) => (
          <span key={stack.label} className="inline-flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: stack.color }}
            />
            <span className="font-semibold">{stack.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
};

const adminNavItems = [
  "Envios",
  "Clientes",
  "Usuários",
  "Produtos e Serviços",
  "Relatórios",
  "Mapa de Calor",
] as const;

const sellerNavItems = ["Envios", "Clientes"] as const;

type DashboardTab = (typeof adminNavItems)[number];

const navIconPaths: Record<DashboardTab, string> = {
  Envios:
    "M3 7h11v8H9a2 2 0 1 0-4 0H3V7Zm11 0h4l3 4v4h-2a2 2 0 1 0-4 0h-1V7Zm-7 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm10 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  Clientes: "M7 14a4 4 0 1 1 8 0v1H7v-1Zm-3 8a6 6 0 0 1 16 0",
  "Usuários":
    "M16 11a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 8 0 0 1 16 0",
  "Produtos e Serviços": "M5 6h6v5H5V6Zm8 0h6v5h-6V6ZM5 13h6v5H5v-5Zm8 0h6v5h-6v-5Z",
  "Relatórios": "M4 18V6m0 12h16M8 14v-4m4 6V8m4 8v-6",
  "Mapa de Calor": "M4 5h6v6H4V5Zm10 0h6v6h-6V5ZM4 13h6v6H4v-6Zm10 3h6v3h-6v-3Z",
};

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8080";
const inviteBaseUrls = (process.env.NEXT_PUBLIC_INVITE_BASE_URLS ?? "")
  .split(",")
  .map((baseUrl) => baseUrl.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const resolveInviteBaseUrls = () => {
  if (inviteBaseUrls.length > 0) return inviteBaseUrls;
  if (typeof window !== "undefined" && window.location.origin) {
    return [window.location.origin.replace(/\/+$/, "")];
  }
  return [];
};

const buildInviteLinksFromToken = (token?: string) => {
  if (!token) return [];
  return Array.from(
    new Set(
      resolveInviteBaseUrls().map(
        (baseUrl) => `${baseUrl}/cadastro/cliente?token=${token}`,
      ),
    ),
  );
};

const ensureInviteLinks = (links: unknown, token?: string) => {
  const parsedLinks = Array.isArray(links)
    ? links.filter(
        (value): value is string =>
          typeof value === "string" && value.trim().length > 0,
      )
    : [];
  if (parsedLinks.length > 0) {
    return Array.from(new Set(parsedLinks));
  }
  return buildInviteLinksFromToken(token);
};

const inviteHostLabel = (link: string) => {
  try {
    return new URL(link).host;
  } catch {
    return "link";
  }
};

const formatDate = (value?: string) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("pt-BR");
};

const formatDateTime = (value?: string) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("pt-BR");
};

const normalizeShipmentIssueReports = (
  shipment: Record<string, unknown>
): ShipmentIssueReport[] => {
  const source = Array.isArray(shipment.issueReports) ? shipment.issueReports : [];
  const reports = source
    .map((raw, index) => {
      const report = raw as Record<string, unknown>;
      const description =
        typeof report.description === "string" ? report.description.trim() : "";
      const photos = Array.isArray(report.photos)
        ? report.photos
            .map((item) => (typeof item === "string" ? item.trim() : ""))
            .filter(Boolean)
        : [];
      if (!description && photos.length === 0) return null;
      const id =
        typeof report.id === "string" && report.id.trim().length > 0
          ? report.id.trim()
          : `issue-${index + 1}`;
      return {
        id,
        description: description || "Problema reportado",
        photos,
        createdAt: typeof report.createdAt === "string" ? report.createdAt : "",
        updatedAt: typeof report.updatedAt === "string" ? report.updatedAt : "",
        createdBy: typeof report.createdBy === "string" ? report.createdBy : "",
        resolved: Boolean(report.resolved),
        resolvedAt: typeof report.resolvedAt === "string" ? report.resolvedAt : "",
        resolvedBy: typeof report.resolvedBy === "string" ? report.resolvedBy : "",
        resolutionNote:
          typeof report.resolutionNote === "string" ? report.resolutionNote : "",
      } as ShipmentIssueReport;
    })
    .filter((item): item is ShipmentIssueReport => Boolean(item));

  if (reports.length > 0) return reports;

  const legacyDescription =
    typeof shipment.issueDescription === "string" ? shipment.issueDescription.trim() : "";
  const legacyPhotos = Array.isArray(shipment.issuePhotos)
    ? shipment.issuePhotos
        .map((item) => (typeof item === "string" ? item.trim() : ""))
        .filter(Boolean)
    : [];
  if (!legacyDescription && legacyPhotos.length === 0) return [];
  return [
    {
      id: "legacy-issue",
      description: legacyDescription || "Problema reportado",
      photos: legacyPhotos,
      createdAt:
        typeof shipment.updatedAt === "string"
          ? shipment.updatedAt
          : typeof shipment.createdAt === "string"
            ? shipment.createdAt
            : "",
      updatedAt:
        typeof shipment.updatedAt === "string"
          ? shipment.updatedAt
          : typeof shipment.createdAt === "string"
            ? shipment.createdAt
            : "",
      resolved: false,
    },
  ];
};

const summarizeShipmentIssueState = (reports: ShipmentIssueReport[]) => {
  const current = reports.find((item) => !item.resolved) ?? reports[0];
  return {
    issueDescription: current?.description ?? "",
    issuePhotos: current?.photos ?? [],
    unresolvedCount: reports.filter((item) => !item.resolved).length,
  };
};

const normalizeShipmentItem = (item: Record<string, unknown>): Shipment => {
  const issueReports = normalizeShipmentIssueReports(item);
  const summary = summarizeShipmentIssueState(issueReports);
  return {
    ...(item as Shipment),
    issueReports,
    issueDescription: summary.issueDescription,
    issuePhotos: summary.issuePhotos,
    issueUnresolvedCount: summary.unresolvedCount,
  };
};

const formatUserRole = (role?: UserRole) => {
  if (role === "admin") return "Administrador";
  if (role === "seller") return "Vendedor";
  if (role === "client") return "Cliente";
  return "-";
};

const toDayStamp = (date: Date) => date.toISOString().slice(0, 10);

const formatCurrency = (value?: number) => {
  if (!Number.isFinite(value)) return "-";
  return value?.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
};

const formatDurationMs = (value?: number) => {
  const ms = Number(value ?? 0) || 0;
  if (!ms) return "-";
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.round(totalSeconds / 60);
  return `${minutes}min`;
};

const buildCsv = (rows: Array<Array<string | number | null | undefined>>) =>
  rows
    .map((row) =>
      row
        .map((cell) => {
          const value = cell === null || cell === undefined ? "" : String(cell);
          return `"${value.replace(/"/g, '""')}"`;
        })
        .join(",")
    )
    .join("\n");

export default function AdminPanelPage() {
  const { getToken, signOutUser, role } = useAuth();
  const isAdmin = role === "admin";
  const navItems = useMemo<DashboardTab[]>(
    () => (isAdmin ? [...adminNavItems] : [...sellerNavItems]),
    [isAdmin]
  );
  const [clients, setClients] = useState<Client[]>([]);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [sellerProfiles, setSellerProfiles] = useState<SellerProfile[]>([]);
  const [shipmentStatusItems, setShipmentStatusItems] = useState<ShipmentStatus[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<DashboardTab>(adminNavItems[0]);
  const [isNavCollapsed, setIsNavCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileActionsOpen, setMobileActionsOpen] = useState(false);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [inviteLinks, setInviteLinks] = useState<string[]>([]);
  const [inviteExpiresInHours, setInviteExpiresInHours] = useState(48);
  const [inviteItems, setInviteItems] = useState<InviteItem[]>([]);
  const [clientPasswordLink, setClientPasswordLink] = useState<string | null>(
    null
  );
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [issueUpdatingKey, setIssueUpdatingKey] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showShipmentForm, setShowShipmentForm] = useState(false);
  const [showDocumentForm, setShowDocumentForm] = useState(false);
  const [showCatalogForm, setShowCatalogForm] = useState(false);
  const [showClientForm, setShowClientForm] = useState(false);
  const [editingShipmentId, setEditingShipmentId] = useState<string | null>(null);
  const [editingDocumentId, setEditingDocumentId] = useState<string | null>(null);
  const [editingCatalogId, setEditingCatalogId] = useState<string | null>(null);
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [shipmentDetailsId, setShipmentDetailsId] = useState<string | null>(null);
  const [clientDetailsId, setClientDetailsId] = useState<string | null>(null);
  const [shipmentStatusFilter, setShipmentStatusFilter] = useState("Todos");
  const [shipmentSellerFilter, setShipmentSellerFilter] = useState("Todos");
  const [shipmentSearch, setShipmentSearch] = useState("");
  const [newShipmentStatus, setNewShipmentStatus] = useState("");
  const [editingShipmentStatusId, setEditingShipmentStatusId] = useState<string | null>(
    null
  );
  const [editingShipmentStatusName, setEditingShipmentStatusName] = useState("");
  const [editingShipmentStatusColor, setEditingShipmentStatusColor] =
    useState("#730790");
  const [newShipmentStatusInitial, setNewShipmentStatusInitial] = useState(false);
  const [newShipmentStatusFinal, setNewShipmentStatusFinal] = useState(false);
  const [newShipmentStatusColor, setNewShipmentStatusColor] = useState("#730790");
  const [editingShipmentStatusInitial, setEditingShipmentStatusInitial] =
    useState(false);
  const [editingShipmentStatusFinal, setEditingShipmentStatusFinal] = useState(false);
  const [showStatusManager, setShowStatusManager] = useState(false);
  const [documentTypeFilter, setDocumentTypeFilter] = useState("Todos");
  const [clientStatusFilter, setClientStatusFilter] = useState("Todos");
  const [clientSellerFilter, setClientSellerFilter] = useState("Todos");
  const [catalogStatusFilter, setCatalogStatusFilter] = useState("Todos");
  const [catalogTypeFilter, setCatalogTypeFilter] = useState("Todos");
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState("Todos");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogImageUrls, setCatalogImageUrls] = useState<Record<string, string>>(
    {}
  );
  const [showClientDirectory, setShowClientDirectory] = useState(false);
  const [clientDirectorySearch, setClientDirectorySearch] = useState("");
  const [shipmentForm, setShipmentForm] = useState({
    clientId: "",
    code: "",
    eta: "",
    status: "",
    description: "",
  });
  const [shipmentFiles, setShipmentFiles] = useState<File[]>([]);
  const [shipmentExistingPhotos, setShipmentExistingPhotos] = useState<string[]>([]);
  const [shipmentPhotoUrls, setShipmentPhotoUrls] = useState<Record<string, string>>(
    {}
  );
  const [shipmentPhotoPreviews, setShipmentPhotoPreviews] = useState<string[]>([]);
  const [shipmentPhotoError, setShipmentPhotoError] = useState<string | null>(null);
  const [shipmentDocuments, setShipmentDocuments] = useState<
    Array<{ name: string; file: File | null }>
  >([]);
  const [shipmentExistingDocuments, setShipmentExistingDocuments] = useState<
    ShipmentDocument[]
  >([]);
  const [shipmentDocumentError, setShipmentDocumentError] = useState<string | null>(
    null
  );
  const [documentForm, setDocumentForm] = useState({
    clientId: "",
    name: "",
    description: "",
  });
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [catalogForm, setCatalogForm] = useState({
    name: "",
    type: "produto",
    category: "",
    status: "Ativo",
    price: "",
    description: "",
    materials: "",
  });
  const [catalogHasNoPrice, setCatalogHasNoPrice] = useState(false);
  const [catalogImageFiles, setCatalogImageFiles] = useState<File[]>([]);
  const [catalogImagePreviews, setCatalogImagePreviews] = useState<string[]>([]);
  const [catalogExistingImages, setCatalogExistingImages] = useState<string[]>([]);
  const [catalogImageError, setCatalogImageError] = useState<string | null>(null);
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState("");
  const [clientForm, setClientForm] = useState({
    responsavel: "",
    email: "",
    razaoSocial: "",
    cnpj: "",
    endereco: "",
    telefone: "",
    status: "Ativo",
    notes: "",
  });
  const [heatSeed, setHeatSeed] = useState(1);
  const [analyticsReport, setAnalyticsReport] = useState<AnalyticsReport | null>(
    null
  );
  const [reportDays, setReportDays] = useState(7);
  const [reportFromDay, setReportFromDay] = useState("");
  const [reportToDay, setReportToDay] = useState("");
  const [showReportExport, setShowReportExport] = useState(false);
  const [reportExporting, setReportExporting] = useState(false);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);
  const [reportLeadSearch, setReportLeadSearch] = useState("");
  const [reportLeadInterestFilter, setReportLeadInterestFilter] = useState("");

  const [heatmapPage, setHeatmapPage] = useState<HeatmapPage>("/");
  const [heatmapDevice, setHeatmapDevice] = useState<"desktop" | "mobile">("desktop");
  const [heatmapFromDay, setHeatmapFromDay] = useState("");
  const [heatmapToDay, setHeatmapToDay] = useState("");
  const [heatmapData, setHeatmapData] = useState<HeatmapResponse | null>(null);
  const [heatmapLoading, setHeatmapLoading] = useState(false);
  const [heatmapError, setHeatmapError] = useState<string | null>(null);

  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);
  const [managedUsersLoading, setManagedUsersLoading] = useState(false);
  const [managedUsersError, setManagedUsersError] = useState<string | null>(null);
  const [selectedManagedUserUid, setSelectedManagedUserUid] = useState<string | null>(
    null,
  );
  const [managedUserForm, setManagedUserForm] = useState<{
    displayName: string;
    email: string;
    role: "admin" | "seller" | "client";
    access: "active" | "inactive";
    password: string;
  }>({
    displayName: "",
    email: "",
    role: "seller",
    access: "active",
    password: "",
  });
  const [managedUserSubmitting, setManagedUserSubmitting] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserDisplayName, setNewUserDisplayName] = useState("");
  const [newUserRole, setNewUserRole] = useState<"admin" | "seller" | "client">("seller");
  const [newUserAccess, setNewUserAccess] = useState<"active" | "inactive">("active");
  const [newUserSubmitting, setNewUserSubmitting] = useState(false);

  const shipmentsListRef = useRef<HTMLDivElement | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [collapsedDashboards, setCollapsedDashboards] = useState<
    Record<string, boolean>
  >({});

  const isDashboardCollapsed = (key: string) => Boolean(collapsedDashboards[key]);
  const toggleDashboard = (key: string) => {
    setCollapsedDashboards((prev) => ({
      ...prev,
      [key]: !(prev[key] ?? false),
    }));
  };

  const fileToBase64 = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          const base64 = reader.result.split(",")[1] ?? "";
          resolve(base64);
        } else {
          reject(new Error("file read failed"));
        }
      };
      reader.onerror = () => reject(new Error("file read failed"));
      reader.readAsDataURL(file);
    });

  const removeFilePrefix = (value: string) => value.replace(/^data:[^;]+;base64,/, "");

  const maskDateInput = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 8);
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
  };

  const maskCnpj = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 14);
    if (!digits) return "";
    const part1 = digits.slice(0, 2);
    const part2 = digits.slice(2, 5);
    const part3 = digits.slice(5, 8);
    const part4 = digits.slice(8, 12);
    const part5 = digits.slice(12, 14);
    let result = part1;
    if (part2) result += `.${part2}`;
    if (part3) result += `.${part3}`;
    if (part4) result += `/${part4}`;
    if (part5) result += `-${part5}`;
    return result;
  };

  const maskPhone = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 11);
    if (!digits) return "";
    const ddd = digits.slice(0, 2);
    const rest = digits.slice(2);
    let result = `(${ddd}`;
    if (digits.length >= 2) result += ")";
    if (rest) result += " ";
    if (rest.length <= 4) return result + rest;
    if (rest.length <= 8) return result + `${rest.slice(0, 4)}-${rest.slice(4)}`;
    return result + `${rest.slice(0, 5)}-${rest.slice(5)}`;
  };

  const digitsOnly = (value?: string) => (value ?? "").replace(/\D/g, "");

  const buildWhatsAppLink = (phone?: string) => {
    const digits = digitsOnly(phone);
    if (!digits) return null;
    const normalized = digits.startsWith("55") ? digits : `55${digits}`;
    return `https://wa.me/${normalized}`;
  };

  const generateShipmentCode = useCallback(
    (baseDate = new Date()) => {
      const dateStamp = baseDate.toISOString().slice(0, 10).replace(/-/g, "");
      const prefix = `MBX-${dateStamp}-`;
      const maxSequence = shipments.reduce((acc, shipment) => {
        if (!shipment.code || !shipment.code.startsWith(prefix)) return acc;
        const sequence = Number(shipment.code.slice(prefix.length));
        if (!Number.isFinite(sequence)) return acc;
        return Math.max(acc, sequence);
      }, 0);
      const next = String(maxSequence + 1).padStart(4, "0");
      return `${prefix}${next}`;
    },
    [shipments]
  );

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("megabox_admin_theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      setTheme(savedTheme);
      return;
    }
    if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
      setTheme("dark");
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("megabox_admin_theme", theme);
  }, [theme]);

  useEffect(() => {
    try {
      const savedNav = window.localStorage.getItem("megabox_admin_nav");
      if (savedNav === "collapsed") {
        setIsNavCollapsed(true);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        "megabox_admin_nav",
        isNavCollapsed ? "collapsed" : "expanded"
      );
    } catch {
      // ignore
    }
  }, [isNavCollapsed]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const urls = catalogImageFiles.map((file) => URL.createObjectURL(file));
    setCatalogImagePreviews(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [catalogImageFiles]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const urls = shipmentFiles.map((file) => URL.createObjectURL(file));
    setShipmentPhotoPreviews(urls);
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [shipmentFiles]);

  const fetchWithToken = useCallback(
    async (url: string, options: RequestInit = {}) => {
      const token = await getToken();
      if (!token) {
        throw new Error("Sem token");
      }
      return fetch(url, {
        ...options,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(options.headers ?? {}),
        },
      });
    },
    [getToken]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const listLimit = isAdmin ? "500" : "200";
      const [clientsRes, shipmentsRes, documentsRes, catalogRes, statusesRes, invitesRes] =
        await Promise.all([
          fetchWithToken(`${apiBase}/api/clients?limit=${listLimit}`),
          fetchWithToken(`${apiBase}/api/shipments?limit=${listLimit}`),
          fetchWithToken(`${apiBase}/api/documents`),
          fetchWithToken(`${apiBase}/api/catalog`),
          fetchWithToken(`${apiBase}/api/shipment-statuses`),
          fetchWithToken(`${apiBase}/api/invites`),
        ]);

      if (clientsRes.ok) {
        const data = await clientsRes.json();
        const items = (data.items ?? []).filter((item: Client) => {
          const hasIdentity =
            item.email ||
            item.razaoSocial ||
            item.responsavel ||
            item.name ||
            item.cnpj ||
            item.telefone;
          return Boolean(hasIdentity);
        });
        setClients(items);
      } else if (clientsRes.status === 404) {
        const legacyRes = await fetchWithToken(`${apiBase}/api/partners`);
        if (legacyRes.ok) {
          const data = await legacyRes.json();
          const items = (data.items ?? []).filter((item: Client) => {
            const hasIdentity =
              item.email ||
              item.razaoSocial ||
              item.responsavel ||
              item.name ||
              item.cnpj ||
              item.telefone;
            return Boolean(hasIdentity);
          });
          setClients(items);
        } else {
          setActionError("Não foi possível carregar os clientes.");
        }
      } else {
        setActionError("Não foi possível carregar os clientes.");
      }
      if (shipmentsRes.ok) {
        const data = await shipmentsRes.json();
        const items = Array.isArray(data?.items)
          ? data.items.map((item: Record<string, unknown>) => normalizeShipmentItem(item))
          : [];
        setShipments(items);
      }
      if (documentsRes.ok) {
        const data = await documentsRes.json();
        setDocuments(data.items ?? []);
      }
      if (catalogRes.ok) {
        const data = await catalogRes.json();
        setCatalog(data.items ?? []);
      }
      if (statusesRes.ok) {
        const data = await statusesRes.json();
            const values = (data.items ?? [])
              .map(
                (item: {
                  id?: string;
                  name?: string;
                  isInitial?: boolean;
                  isFinal?: boolean;
                  color?: string;
                }) => ({
                  id: item.id ?? "",
                  name: item.name ?? "",
                  isInitial: item.isInitial ?? false,
                  isFinal: item.isFinal ?? false,
                  color: item.color ?? "",
                })
              )
              .filter((item: ShipmentStatus) => item.id && item.name);
        setShipmentStatusItems(values);
      }
      if (invitesRes.ok) {
        const data = await invitesRes.json();
        setInviteItems((data.items ?? []).slice(0, 50));
      }
    } catch {
      setActionError("Não foi possível carregar os dados.");
    } finally {
      setLoading(false);
    }
  }, [fetchWithToken, isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const loadSellerProfiles = useCallback(async () => {
    if (!isAdmin) {
      setSellerProfiles([]);
      return;
    }

    try {
      const res = await fetchWithToken(`${apiBase}/api/seller/users?limit=500`);
      if (!res.ok) {
        setSellerProfiles([]);
        return;
      }

      const data = await res.json();
      const sellers: unknown[] = Array.isArray(data?.sellers) ? data.sellers : [];
      setSellerProfiles(
        sellers
          .map((entry): SellerProfile => {
            const item = (entry ?? {}) as Record<string, unknown>;
            return {
              uid: String(item.uid ?? ""),
              email: String(item.email ?? ""),
              createdAt: typeof item.createdAt === "string" ? item.createdAt : undefined,
            };
          })
          .filter((item) => item.uid)
      );
    } catch {
      setSellerProfiles([]);
    }
  }, [fetchWithToken, isAdmin]);

  useEffect(() => {
    loadSellerProfiles();
  }, [loadSellerProfiles]);

  useEffect(() => {
    setActionMessage(null);
    setActionError(null);
  }, [activeTab]);

  useEffect(() => {
    if (catalogHasNoPrice && catalogForm.price) {
      setCatalogForm((prev) => ({ ...prev, price: "" }));
    }
  }, [catalogHasNoPrice, catalogForm.price]);

  useEffect(() => {
    if (reportFromDay || reportToDay) return;
    const now = Date.now();
    const to = toDayStamp(new Date(now));
    const from = toDayStamp(new Date(now - (reportDays - 1) * 24 * 60 * 60 * 1000));
    setReportFromDay(from);
    setReportToDay(to);
  }, [reportDays, reportFromDay, reportToDay]);

  useEffect(() => {
    if (heatmapFromDay || heatmapToDay) return;
    const now = Date.now();
    const to = toDayStamp(new Date(now));
    const from = toDayStamp(new Date(now - 6 * 24 * 60 * 60 * 1000));
    setHeatmapFromDay(from);
    setHeatmapToDay(to);
  }, [heatmapFromDay, heatmapToDay]);

  const loadAnalytics = useCallback(async () => {
    setAnalyticsError(null);
    setAnalyticsLoading(true);
    try {
      const params = new URLSearchParams({
        leadLimit: "400",
      });
      if (reportFromDay && reportToDay) {
        params.set("fromDay", reportFromDay);
        params.set("toDay", reportToDay);
      } else {
        params.set("days", String(reportDays));
      }
      const res = await fetchWithToken(`${apiBase}/api/analytics/report?${params}`);
      if (!res.ok) {
        throw new Error("report fetch failed");
      }
      const data = (await res.json()) as AnalyticsReport;
      setAnalyticsReport(data);
    } catch {
      setAnalyticsError("Não foi possível carregar os relatórios.");
      setAnalyticsReport(null);
    } finally {
      setAnalyticsLoading(false);
    }
  }, [fetchWithToken, reportDays, reportFromDay, reportToDay]);

  const loadHeatmap = useCallback(async () => {
    setHeatmapError(null);
    setHeatmapLoading(true);
    try {
      const params = new URLSearchParams({
        page: heatmapPage,
        device: heatmapDevice,
      });
      if (heatmapFromDay && heatmapToDay) {
        params.set("fromDay", heatmapFromDay);
        params.set("toDay", heatmapToDay);
      } else {
        params.set("days", "7");
      }
      const res = await fetchWithToken(`${apiBase}/api/analytics/heatmap?${params}`);
      if (!res.ok) {
        throw new Error("heatmap fetch failed");
      }
      const data = await res.json();
      setHeatmapData(data as HeatmapResponse);
    } catch {
      setHeatmapError("Não foi possível carregar o mapa de calor.");
      setHeatmapData(null);
    } finally {
      setHeatmapLoading(false);
    }
  }, [fetchWithToken, heatmapDevice, heatmapFromDay, heatmapPage, heatmapToDay]);

  const loadManagedUsers = useCallback(async () => {
    setManagedUsersError(null);
    setManagedUsersLoading(true);

    try {
      const params = new URLSearchParams({ limit: "500" });
      const res = await fetchWithToken(`${apiBase}/api/admin/users?${params.toString()}`);

      if (!res.ok) {
        throw new Error("users fetch failed");
      }

      const data = await res.json();
      const users: unknown[] = Array.isArray(data.users) ? data.users : [];
      setManagedUsers(
        users
          .map((entry: unknown): ManagedUser => {
            const user = (entry ?? {}) as Record<string, unknown>;
            const rawRole = user.role;
            const roleValue: UserRole =
              rawRole === "admin" || rawRole === "seller" || rawRole === "client"
                ? rawRole
                : "unknown";
            return {
              uid: String(user.uid ?? ""),
              email: String(user.email ?? ""),
              displayName: typeof user.displayName === "string" ? user.displayName : "",
              role: roleValue,
              disabled: Boolean(user.disabled),
              createdAt: typeof user.createdAt === "string" ? user.createdAt : undefined,
              lastSignInAt:
                typeof user.lastSignInAt === "string" ? user.lastSignInAt : undefined,
            };
          })
          .filter((user: ManagedUser) => user.uid)
      );
    } catch {
      setManagedUsersError("Não foi possível carregar os usuários.");
      setManagedUsers([]);
    } finally {
      setManagedUsersLoading(false);
    }
  }, [fetchWithToken]);

  const selectedManagedUser = useMemo(
    () => managedUsers.find((user) => user.uid === selectedManagedUserUid) ?? null,
    [managedUsers, selectedManagedUserUid]
  );

  const openManagedUserEditor = useCallback((user: ManagedUser) => {
    const roleValue =
      user.role === "admin" || user.role === "seller" || user.role === "client"
        ? user.role
        : "seller";

    setSelectedManagedUserUid(user.uid);
    setManagedUserForm({
      displayName: user.displayName ?? "",
      email: user.email ?? "",
      role: roleValue,
      access: user.disabled ? "inactive" : "active",
      password: "",
    });
  }, []);

  const saveManagedUser = useCallback(async () => {
    if (!selectedManagedUserUid) {
      setActionError("Selecione um usuário para editar.");
      return;
    }

    const email = managedUserForm.email.trim();
    const displayName = managedUserForm.displayName.trim();
    const password = managedUserForm.password.trim();

    if (!email) {
      setActionError("Informe o e-mail do usuário.");
      return;
    }

    if (password && password.length < 6) {
      setActionError("A senha deve ter no mínimo 6 caracteres.");
      return;
    }

    setManagedUserSubmitting(true);
    setActionError(null);
    setActionMessage(null);

    try {
      const payload: Record<string, unknown> = {
        email,
        displayName,
        role: managedUserForm.role,
        disabled: managedUserForm.access === "inactive",
      };
      if (password) {
        payload.password = password;
      }

      const res = await fetchWithToken(`${apiBase}/api/admin/users/${selectedManagedUserUid}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error("user patch failed");
      }

      const updatedRaw = (await res.json()) as Partial<ManagedUser>;
      const updatedRole =
        updatedRaw.role === "admin" || updatedRaw.role === "seller" || updatedRaw.role === "client"
          ? updatedRaw.role
          : managedUserForm.role;

      setManagedUserForm((prev) => ({
        ...prev,
        displayName:
          typeof updatedRaw.displayName === "string" ? updatedRaw.displayName : displayName,
        email: typeof updatedRaw.email === "string" ? updatedRaw.email : email,
        role: updatedRole,
        access: updatedRaw.disabled ? "inactive" : "active",
        password: "",
      }));
      setActionMessage("Usuário atualizado com sucesso.");
      await loadManagedUsers();
    } catch {
      setActionError("Não foi possível atualizar o usuário.");
    } finally {
      setManagedUserSubmitting(false);
    }
  }, [apiBase, fetchWithToken, loadManagedUsers, managedUserForm, selectedManagedUserUid]);

  const createManagedUser = useCallback(async () => {
    const email = newUserEmail.trim();
    const password = newUserPassword.trim();
    const displayName = newUserDisplayName.trim();

    if (!email || !password) {
      setActionError("Informe e-mail e senha para criar o usuário.");
      return;
    }

    setNewUserSubmitting(true);
    setActionError(null);
    setActionMessage(null);

    try {
      const res = await fetchWithToken(`${apiBase}/api/admin/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          displayName,
          role: newUserRole,
          disabled: newUserAccess === "inactive",
        }),
      });

      if (!res.ok) {
        throw new Error("user create failed");
      }

      setActionMessage("Usuário criado com sucesso.");
      setNewUserEmail("");
      setNewUserPassword("");
      setNewUserDisplayName("");
      setNewUserRole("seller");
      setNewUserAccess("active");
      await loadManagedUsers();
    } catch {
      setActionError("Não foi possível criar o usuário.");
    } finally {
      setNewUserSubmitting(false);
    }
  }, [
    fetchWithToken,
    loadManagedUsers,
    newUserAccess,
    newUserDisplayName,
    newUserEmail,
    newUserPassword,
    newUserRole,
  ]);

  const openHeatmapViewer = useCallback(() => {
    const params = new URLSearchParams({
      page: heatmapPage,
      device: heatmapDevice,
    });
    if (heatmapFromDay && heatmapToDay) {
      params.set("fromDay", heatmapFromDay);
      params.set("toDay", heatmapToDay);
    } else {
      params.set("days", "7");
    }
    const basePath = isAdmin ? "/painel/administrador" : "/painel/vendedor";
    window.open(`${basePath}/heatmap?${params.toString()}`, "_blank", "noopener");
  }, [heatmapDevice, heatmapFromDay, heatmapPage, heatmapToDay, isAdmin]);

  useEffect(() => {
    if (activeTab === "Relatórios") {
      loadAnalytics();
    }
  }, [activeTab, loadAnalytics]);

  useEffect(() => {
    if (activeTab === "Usuários" && isAdmin) {
      loadManagedUsers();
    }
  }, [activeTab, isAdmin, loadManagedUsers]);

  useEffect(() => {
    if (!selectedManagedUserUid) return;
    const exists = managedUsers.some((user) => user.uid === selectedManagedUserUid);
    if (!exists) {
      setSelectedManagedUserUid(null);
    }
  }, [managedUsers, selectedManagedUserUid]);

  useEffect(() => {
    if (!shipmentDetailsId) return;
    const exists = shipments.some((shipment) => shipment.id === shipmentDetailsId);
    if (!exists) {
      setShipmentDetailsId(null);
    }
  }, [shipmentDetailsId, shipments]);

  useEffect(() => {
    if (!clientDetailsId) return;
    const exists = clients.some((client) => client.id === clientDetailsId);
    if (!exists) {
      setClientDetailsId(null);
    }
  }, [clientDetailsId, clients]);

  useEffect(() => {
    if (isAdmin) return;
    setShipmentSellerFilter("Todos");
    setClientSellerFilter("Todos");
  }, [isAdmin]);

  useEffect(() => {
    if (activeTab === "Mapa de Calor") {
      loadHeatmap();
    }
  }, [activeTab, loadHeatmap, heatSeed]);

  useEffect(() => {
    if (!navItems.includes(activeTab)) {
      setActiveTab(navItems[0]);
    }
  }, [activeTab, navItems]);


  const metrics = useMemo(() => {
    const activeClients = clients.filter((p) => p.status === "Ativo").length;
    const inTransit = shipments.filter((s) => s.status === "Em transito").length;
    const pending = shipments.filter((s) => s.status === "Aguardando confirmacao").length;
    const issues = shipments.filter((s) =>
      normalizeShipmentIssueReports(s as unknown as Record<string, unknown>).some(
        (item) => !item.resolved
      )
    ).length;
    const delivered = shipments.filter((s) => s.status === "Entregue").length;

    const products = catalog.filter((item) => item.type === "produto").length;
    const services = catalog.filter((item) => item.type === "servico").length;

    return {
      activeClients: activeClients || clients.length,
      clientsTotal: clients.length,
      shipmentsTotal: shipments.length,
      inTransit,
      pending,
      issues,
      delivered,
      documentsTotal: documents.length,
      catalogTotal: catalog.length,
      products,
      services,
    };
  }, [clients, shipments, documents, catalog]);

  const availableShipmentStatuses = useMemo(() => {
    return shipmentStatusItems
      .map((item) => item.name)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }, [shipmentStatusItems]);

  const initialShipmentStatus = useMemo(() => {
    const initial = shipmentStatusItems.find((item) => item.isInitial)?.name;
    if (initial) return initial;
    return shipmentStatusItems[0]?.name ?? "";
  }, [shipmentStatusItems]);

  const shipmentStatusOptions = useMemo(() => {
    return ["Todos", ...availableShipmentStatuses];
  }, [availableShipmentStatuses]);

  const documentTypeOptions = useMemo(() => {
    const values = Array.from(new Set(documents.map((item) => item.type).filter(Boolean)));
    return ["Todos", ...values];
  }, [documents]);

  const clientStatusOptions = useMemo(() => {
    const values = Array.from(new Set(clients.map((item) => item.status).filter(Boolean)));
    return ["Todos", ...values];
  }, [clients]);

  const catalogStatusOptions = useMemo(() => {
    const values = Array.from(new Set(catalog.map((item) => item.status).filter(Boolean)));
    return ["Todos", ...values];
  }, [catalog]);

  const catalogTypeOptions = useMemo(() => {
    const values = Array.from(new Set(catalog.map((item) => item.type).filter(Boolean)))
      .filter((value) => value !== "categoria");
    return ["Todos", ...values];
  }, [catalog]);

  const catalogCategoryOptions = useMemo(() => {
    const values = Array.from(
      new Set(
        [
          ...catalog.map((item) => item.category),
          ...catalog.filter((item) => item.type === "categoria").map((item) => item.name),
        ].filter(Boolean)
      )
    );
    return ["Todos", ...values];
  }, [catalog]);

  const catalogCategoryNames = useMemo(() => {
    const values = Array.from(
      new Set(
        catalog
          .filter((item) => item.type === "categoria" && item.status !== "Inativo")
          .map((item) => item.name)
          .filter(Boolean)
      )
    );
    return values;
  }, [catalog]);

  useEffect(() => {
    if (!availableShipmentStatuses.length) {
      if (shipmentForm.status) {
        setShipmentForm((prev) => ({ ...prev, status: "" }));
      }
      return;
    }
    if (!availableShipmentStatuses.includes(shipmentForm.status)) {
      setShipmentForm((prev) => ({
        ...prev,
        status: initialShipmentStatus || availableShipmentStatuses[0],
      }));
    }
  }, [availableShipmentStatuses, initialShipmentStatus, shipmentForm.status]);

  const clientLookup = useMemo(() => {
    const map = new Map<string, string>();
    clients.forEach((client) => {
      const label = formatClientLabel(client);
      if (client.id) {
        map.set(client.id, label || client.id);
      }
    });
    return map;
  }, [clients]);

  const sellerLookup = useMemo(() => {
    const map = new Map<string, string>();

    sellerProfiles.forEach((seller) => {
      if (!seller.uid) return;
      map.set(seller.uid, seller.email || seller.uid);
    });

    managedUsers.forEach((user) => {
      if (user.role !== "seller" || !user.uid) return;
      const label = user.displayName?.trim() || user.email || user.uid;
      map.set(user.uid, label);
    });

    clients.forEach((client) => {
      if (!client.sellerId || map.has(client.sellerId)) return;
      map.set(client.sellerId, client.sellerId);
    });

    shipments.forEach((shipment) => {
      if (!shipment.sellerId || map.has(shipment.sellerId)) return;
      map.set(shipment.sellerId, shipment.sellerId);
    });

    return map;
  }, [clients, managedUsers, sellerProfiles, shipments]);

  const sellerFilterOptions = useMemo(() => {
    const ids = new Set<string>();

    clients.forEach((client) => {
      if (client.sellerId) ids.add(client.sellerId);
    });
    shipments.forEach((shipment) => {
      if (shipment.sellerId) ids.add(shipment.sellerId);
    });
    sellerProfiles.forEach((seller) => {
      if (seller.uid) ids.add(seller.uid);
    });
    managedUsers.forEach((user) => {
      if (user.role === "seller" && user.uid) ids.add(user.uid);
    });

    return ["Todos", ...Array.from(ids).sort((a, b) => {
      const aLabel = sellerLookup.get(a) ?? a;
      const bLabel = sellerLookup.get(b) ?? b;
      return aLabel.localeCompare(bLabel);
    })];
  }, [clients, managedUsers, sellerLookup, sellerProfiles, shipments]);

  const resolveSellerLabel = useCallback(
    (sellerId?: string) => {
      if (!sellerId) return "Sem vendedor";
      return sellerLookup.get(sellerId) ?? sellerId;
    },
    [sellerLookup]
  );

  useEffect(() => {
    if (shipmentSellerFilter === "Todos") return;
    if (!sellerFilterOptions.includes(shipmentSellerFilter)) {
      setShipmentSellerFilter("Todos");
    }
  }, [sellerFilterOptions, shipmentSellerFilter]);

  useEffect(() => {
    if (clientSellerFilter === "Todos") return;
    if (!sellerFilterOptions.includes(clientSellerFilter)) {
      setClientSellerFilter("Todos");
    }
  }, [clientSellerFilter, sellerFilterOptions]);

  const reportSeries = useMemo(
    () => (Array.isArray(analyticsReport?.series) ? analyticsReport?.series : []),
    [analyticsReport]
  );

  const reportTotals = useMemo(() => {
    const base: AnalyticsReportTotals = {
      pageViewsHome: 0,
      pageViewsCatalog: 0,
      heatClicksHome: 0,
      heatClicksCatalog: 0,
      siteWhatsappClicks: 0,
      catalogWhatsappClicks: 0,
      quoteFormSubmits: 0,
      detailsOpens: 0,
      photoViews: 0,
      uniqueVisitors: 0,
      uniqueSessions: 0,
      avgDetailsDurationMs: 0,
    };

    if (!analyticsReport?.totals) return base;

    return {
      ...base,
      ...analyticsReport.totals,
    };
  }, [analyticsReport]);

  const reportFormLeads = useMemo(
    () => (Array.isArray(analyticsReport?.leads) ? analyticsReport?.leads : []),
    [analyticsReport]
  );

  const reportFormByPage = useMemo(() => {
    const total = reportFormLeads.length;
    const counts = new Map<string, number>();
    reportFormLeads.forEach((lead) => {
      const page = (lead.page ?? "").trim() || "/";
      counts.set(page, (counts.get(page) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([page, count]) => ({
        page,
        count,
        pct: total ? (count / total) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count || a.page.localeCompare(b.page));
  }, [reportFormLeads]);

  const reportFormByDevice = useMemo(() => {
    const total = reportFormLeads.length;
    const counts = new Map<string, number>();
    reportFormLeads.forEach((lead) => {
      const device = (lead.device ?? "").trim() || "unknown";
      counts.set(device, (counts.get(device) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([device, count]) => ({
        device,
        count,
        pct: total ? (count / total) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count || a.device.localeCompare(b.device));
  }, [reportFormLeads]);

  const reportInterests = useMemo(() => {
    const total = reportFormLeads.length;
    const counts = new Map<string, number>();

    reportFormLeads.forEach((lead) => {
      const raw = lead.itemName ?? lead.itemId ?? "";
      const label = String(raw).trim() || "Não informado";
      counts.set(label, (counts.get(label) ?? 0) + 1);
    });

    const rows = Array.from(counts.entries())
      .map(([label, count]) => ({
        label,
        count,
        pct: total ? (count / total) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

    return {
      total,
      unique: rows.length,
      rows,
    };
  }, [reportFormLeads]);

  const reportLeadInterestOptions = useMemo(() => {
    return reportInterests.rows.map((row) => row.label).filter(Boolean);
  }, [reportInterests.rows]);

  const filteredReportLeads = useMemo(() => {
    const query = reportLeadSearch.trim().toLowerCase();
    const interest = reportLeadInterestFilter.trim();

    return reportFormLeads.filter((lead) => {
      const leadInterest =
        String(lead.itemName ?? lead.itemId ?? "").trim() || "Não informado";

      if (interest && leadInterest !== interest) return false;
      if (!query) return true;

      const haystack = [
        lead.leadName,
        lead.leadCompany,
        lead.leadEmail,
        lead.leadPhone,
        lead.leadCnpj,
        lead.leadCity,
        lead.leadState,
        leadInterest,
        lead.page,
        lead.device,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [reportFormLeads, reportLeadInterestFilter, reportLeadSearch]);

  const filteredShipments = useMemo(() => {
    const query = shipmentSearch.trim().toLowerCase();
    return shipments.filter((item) => {
      if (shipmentStatusFilter !== "Todos" && item.status !== shipmentStatusFilter) {
        return false;
      }
      if (isAdmin && shipmentSellerFilter !== "Todos" && item.sellerId !== shipmentSellerFilter) {
        return false;
      }
      if (!query) return true;
      const issueReports = normalizeShipmentIssueReports(item as unknown as Record<string, unknown>);
      const clientLabel = item.clientId ? clientLookup.get(item.clientId) ?? "" : "";
      const sellerLabel = resolveSellerLabel(item.sellerId);
      const haystack = [
        item.code,
        item.status,
        item.eta,
        item.description,
        item.clientId,
        clientLabel,
        item.sellerId,
        sellerLabel,
        ...issueReports.map((issue) => issue.description),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [
    shipments,
    shipmentStatusFilter,
    shipmentSellerFilter,
    shipmentSearch,
    clientLookup,
    isAdmin,
    resolveSellerLabel,
  ]);

  const shipmentStatusCards = useMemo(() => {
    const statuses = availableShipmentStatuses.slice(0, 3);
    return statuses.map((status) => ({
      label: status,
      value: shipments.filter((item) => item.status === status).length,
    }));
  }, [availableShipmentStatuses, shipments]);

  const shipmentStatusColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    shipmentStatusItems.forEach((item) => {
      const key = normalizeStatusName(item.name);
      if (item.color && key) {
        map[key] = item.color;
      }
    });
    return map;
  }, [shipmentStatusItems]);

  const filteredDocuments = useMemo(() => {
    if (documentTypeFilter === "Todos") return documents;
    return documents.filter((item) => item.type === documentTypeFilter);
  }, [documents, documentTypeFilter]);

  const filteredClients = useMemo(() => {
    return clients.filter((item) => {
      if (clientStatusFilter !== "Todos" && item.status !== clientStatusFilter) {
        return false;
      }
      if (isAdmin && clientSellerFilter !== "Todos" && item.sellerId !== clientSellerFilter) {
        return false;
      }
      return true;
    });
  }, [clientSellerFilter, clientStatusFilter, clients, isAdmin]);

  const clientDirectoryItems = useMemo(() => {
    const query = clientDirectorySearch.trim().toLowerCase();
    return filteredClients.filter((client) => {
      if (!query) return true;
      const haystack = [
        client.razaoSocial,
        client.company,
        client.responsavel,
        client.name,
        client.email,
        client.cnpj,
        client.telefone,
        client.phone,
        client.endereco,
        client.city,
        client.sellerId,
        resolveSellerLabel(client.sellerId),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [clientDirectorySearch, filteredClients, resolveSellerLabel]);

  const shipmentDetailsItem = useMemo(
    () => shipments.find((item) => item.id === shipmentDetailsId) ?? null,
    [shipmentDetailsId, shipments]
  );

  const shipmentDetailsReports = useMemo(() => {
    if (!shipmentDetailsItem) return [];
    return normalizeShipmentIssueReports(
      shipmentDetailsItem as unknown as Record<string, unknown>
    );
  }, [shipmentDetailsItem]);

  const clientDetailsItem = useMemo(
    () => clients.find((item) => item.id === clientDetailsId) ?? null,
    [clientDetailsId, clients]
  );

  const clientDetailsWaLink = useMemo(
    () =>
      clientDetailsItem
        ? buildWhatsAppLink(clientDetailsItem.telefone ?? clientDetailsItem.phone)
        : null,
    [clientDetailsItem]
  );

  const filteredCatalog = useMemo(() => {
    return catalog.filter((item) => {
      const statusMatch =
        catalogStatusFilter === "Todos" || item.status === catalogStatusFilter;
      const typeMatch = catalogTypeFilter === "Todos" || item.type === catalogTypeFilter;
      const categoryMatch =
        catalogCategoryFilter === "Todos" || item.category === catalogCategoryFilter;
      return statusMatch && typeMatch && categoryMatch;
    });
  }, [catalog, catalogStatusFilter, catalogTypeFilter, catalogCategoryFilter]);

  const categoryCatalogItems = useMemo(
    () => catalog.filter((item) => item.type === "categoria"),
    [catalog]
  );

  const catalogDetailItems = useMemo(() => {
    const query = catalogSearch.trim().toLowerCase();
    return filteredCatalog
      .filter((item) => item.type !== "categoria")
      .filter((item) => {
        if (!query) return true;
        const haystack = [
          item.name,
          item.description,
          item.category,
          item.type,
          ...(item.materials ?? []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(query);
      });
  }, [filteredCatalog, catalogSearch]);

  useEffect(() => {
    let isActive = true;
    const loadImages = async () => {
      const paths = new Set<string>();
      catalogDetailItems.forEach((item) => {
        const first = item.images?.[0];
        if (first && !first.startsWith("http") && !catalogImageUrls[first]) {
          paths.add(first);
        }
      });
      if (paths.size === 0) return;
      const nextMap: Record<string, string> = {};
      for (const path of paths) {
        try {
          const res = await fetchWithToken(`${apiBase}/api/uploads/signed-url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ path, action: "read" }),
          });
          if (res.ok) {
            const data = await res.json();
            nextMap[path] = data.url;
          }
        } catch {
          // ignore
        }
      }
      if (isActive && Object.keys(nextMap).length > 0) {
        setCatalogImageUrls((prev) => ({ ...prev, ...nextMap }));
      }
    };
    loadImages();
    return () => {
      isActive = false;
    };
  }, [catalogDetailItems, catalogImageUrls, fetchWithToken]);

  useEffect(() => {
    if (!showCatalogForm) return;
    let isActive = true;
    const loadModalImages = async () => {
      const paths = new Set<string>();
      catalogExistingImages.forEach((path) => {
        if (path && !path.startsWith("http") && !catalogImageUrls[path]) {
          paths.add(path);
        }
      });
      if (paths.size === 0) return;
      const nextMap: Record<string, string> = {};
      for (const path of paths) {
        try {
          const res = await fetchWithToken(`${apiBase}/api/uploads/signed-url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ path, action: "read" }),
          });
          if (res.ok) {
            const data = await res.json();
            nextMap[path] = data.url;
          }
        } catch {
          // ignore
        }
      }
      if (isActive && Object.keys(nextMap).length > 0) {
        setCatalogImageUrls((prev) => ({ ...prev, ...nextMap }));
      }
    };

    loadModalImages();
    return () => {
      isActive = false;
    };
  }, [showCatalogForm, catalogExistingImages, catalogImageUrls, fetchWithToken]);

  useEffect(() => {
    if (!showShipmentForm) return;
    let isActive = true;
    const loadShipmentPhotos = async () => {
      const paths = new Set<string>();
      shipmentExistingPhotos.forEach((path) => {
        if (path && !path.startsWith("http") && !shipmentPhotoUrls[path]) {
          paths.add(path);
        }
      });
      if (paths.size === 0) return;

      const nextMap: Record<string, string> = {};
      for (const path of paths) {
        try {
          const res = await fetchWithToken(`${apiBase}/api/uploads/signed-url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ path, action: "read" }),
          });
          if (res.ok) {
            const data = await res.json();
            nextMap[path] = data.url;
          }
        } catch {
          // ignore
        }
      }

      if (isActive && Object.keys(nextMap).length > 0) {
        setShipmentPhotoUrls((prev) => ({ ...prev, ...nextMap }));
      }
    };

    loadShipmentPhotos();
    return () => {
      isActive = false;
    };
  }, [showShipmentForm, shipmentExistingPhotos, shipmentPhotoUrls, fetchWithToken]);

  useEffect(() => {
    if (!shipmentDetailsItem) return;
    let isActive = true;

    const loadShipmentDetailPhotos = async () => {
      const paths = new Set<string>();
      const issuePhotoPaths = shipmentDetailsReports.flatMap((report) => report.photos ?? []);
      [...(shipmentDetailsItem.photos ?? []), ...issuePhotoPaths].forEach((path) => {
        if (path && !path.startsWith("http") && !shipmentPhotoUrls[path]) {
          paths.add(path);
        }
      });

      if (paths.size === 0) return;

      const nextMap: Record<string, string> = {};
      for (const path of paths) {
        try {
          const res = await fetchWithToken(`${apiBase}/api/uploads/signed-url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ path, action: "read" }),
          });
          if (res.ok) {
            const data = await res.json();
            nextMap[path] = data.url;
          }
        } catch {
          // ignore
        }
      }

      if (isActive && Object.keys(nextMap).length > 0) {
        setShipmentPhotoUrls((prev) => ({ ...prev, ...nextMap }));
      }
    };

    loadShipmentDetailPhotos();
    return () => {
      isActive = false;
    };
  }, [apiBase, fetchWithToken, shipmentDetailsItem, shipmentDetailsReports, shipmentPhotoUrls]);

  const handleInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    setInviteError(null);
    setInviteLink(null);
    setInviteLinks([]);

    setInviteLoading(true);
    try {
      const res = await fetchWithToken(`${apiBase}/api/invites`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "",
          name: "",
          expiresInHours: inviteExpiresInHours,
        }),
      });
      if (!res.ok) {
        setInviteError("Não foi possível gerar o convite.");
        return;
      }
      const data = await res.json();
      const linksFromResponse = ensureInviteLinks(data?.links, data?.token);
      const primaryLink =
        typeof data?.link === "string" && data.link.trim().length > 0
          ? data.link
          : linksFromResponse[0] ?? null;

      setInviteLink(primaryLink);
      setInviteLinks(
        primaryLink
          ? Array.from(new Set([primaryLink, ...linksFromResponse]))
          : linksFromResponse,
      );
      await loadData();
    } catch {
      setInviteError("Não foi possível gerar o convite.");
    } finally {
      setInviteLoading(false);
    }
  };

  const handleDeleteInvite = async (id: string) => {
    if (!window.confirm("Deseja excluir este link de convite?")) return;
    setInviteError(null);
    setActionError(null);
    setActionMessage(null);
    try {
      const res = await fetchWithToken(`${apiBase}/api/invites/${id}`, {
        method: "DELETE",
      });
      if (!res.ok && res.status !== 204) {
        throw new Error("delete failed");
      }
      setActionMessage("Link excluido.");
      await loadData();
    } catch {
      setActionError("Não foi possível excluir o link.");
    }
  };

  const handleCreateShipment = async (event: React.FormEvent) => {
    event.preventDefault();
    setActionError(null);
    setActionMessage(null);
    setIsSubmitting(true);
    try {
      if (!shipmentForm.clientId.trim()) {
        setActionError("Selecione um Cliente.");
        setIsSubmitting(false);
        return;
      }
      if (!availableShipmentStatuses.length) {
        setActionError("Cadastre um status antes de registrar um envio.");
        setIsSubmitting(false);
        return;
      }
      if (!shipmentForm.status) {
        setActionError("Selecione um status para o envio.");
        setIsSubmitting(false);
        return;
      }
      if (
        shipmentDocuments.some(
          (doc) => !doc.name.trim() || !doc.file
        )
      ) {
        setActionError("Preencha o nome e anexe o arquivo de cada documento.");
        setIsSubmitting(false);
        return;
      }
      const codeValue = shipmentForm.code.trim() || generateShipmentCode();
      const payload = {
        clientId: shipmentForm.clientId.trim(),
        code: codeValue,
        eta: shipmentForm.eta,
        status: shipmentForm.status,
        description: shipmentForm.description.trim(),
        photos: shipmentExistingPhotos,
      };

      if (shipmentFiles.length > 0) {
        const uploaded: string[] = [];
        for (const file of shipmentFiles) {
          const base64 = await fileToBase64(file);
          const directRes = await fetchWithToken(`${apiBase}/api/uploads/direct`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              data: base64,
              filename: file.name,
              contentType: file.type || "application/octet-stream",
              path: `shipments/${shipmentForm.clientId}/${Date.now()}-${file.name}`,
            }),
          });
          if (!directRes.ok) {
            throw new Error("upload failed");
          }
          const upload = await directRes.json();
          uploaded.push(upload.path);
          await fetchWithToken(`${apiBase}/api/uploads/complete`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              path: upload.path,
              filename: file.name,
              contentType: file.type || "application/octet-stream",
              size: upload.size ?? file.size,
              relatedType: "shipment-photo",
              relatedId: editingShipmentId ?? "",
              description: shipmentForm.description.trim(),
            }),
          });
        }
        payload.photos = [...shipmentExistingPhotos, ...uploaded];
      }

      let shipmentId = editingShipmentId ?? null;

      if (editingShipmentId) {
        await fetchWithToken(`${apiBase}/api/shipments/${editingShipmentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        const createRes = await fetchWithToken(`${apiBase}/api/shipments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!createRes.ok) {
          throw new Error("create failed");
        }
        const created = await createRes.json();
        shipmentId = created?.id ?? null;
      }

      if (shipmentDocuments.length > 0) {
        const uploadedDocs: ShipmentDocument[] = [];
        for (const doc of shipmentDocuments) {
          if (!doc.file || !doc.name.trim()) continue;
          const base64 = await fileToBase64(doc.file);
          const directRes = await fetchWithToken(`${apiBase}/api/uploads/direct`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              data: base64,
              filename: doc.file.name,
              contentType: doc.file.type || "application/octet-stream",
              path: `shipments/${shipmentForm.clientId}/docs/${Date.now()}-${doc.file.name}`,
            }),
          });
          if (!directRes.ok) {
            throw new Error("doc upload failed");
          }
          const upload = await directRes.json();
          uploadedDocs.push({
            name: doc.name.trim(),
            path: upload.path,
            contentType: doc.file.type || "application/octet-stream",
            size: upload.size ?? doc.file.size,
            uploadedAt: new Date().toISOString(),
          });
          await fetchWithToken(`${apiBase}/api/uploads/complete`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              path: upload.path,
              filename: doc.file.name,
              contentType: doc.file.type || "application/octet-stream",
              size: upload.size ?? doc.file.size,
              relatedType: "shipment-document",
              relatedId: shipmentId ?? "",
              description: doc.name.trim(),
            }),
          });
        }

        if (shipmentId) {
          await fetchWithToken(`${apiBase}/api/shipments/${shipmentId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              documents: [...shipmentExistingDocuments, ...uploadedDocs],
            }),
          });
        }
      } else if (shipmentExistingDocuments.length > 0 && shipmentId) {
        await fetchWithToken(`${apiBase}/api/shipments/${shipmentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            documents: shipmentExistingDocuments,
          }),
        });
      }
      setShipmentForm({
        clientId: "",
        code: "",
        eta: "",
        status: initialShipmentStatus || availableShipmentStatuses[0] || "",
        description: "",
      });
      setShipmentFiles([]);
      setShipmentExistingPhotos([]);
      setShipmentPhotoError(null);
      setShipmentDocuments([]);
      setShipmentExistingDocuments([]);
      setShipmentDocumentError(null);
      setEditingShipmentId(null);
      setShowShipmentForm(false);
      setActionMessage(
        editingShipmentId ? "Envio atualizado com sucesso." : "Envio registrado com sucesso."
      );
      await loadData();
    } catch {
      setActionError(
        editingShipmentId ? "Não foi possível atualizar o envio." : "Não foi possível registrar o envio."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateDocument = async (event: React.FormEvent) => {
    event.preventDefault();
    setActionError(null);
    setActionMessage(null);
    setIsSubmitting(true);
    try {
      if (!documentForm.clientId.trim()) {
        setActionError("Selecione um Cliente.");
        setIsSubmitting(false);
        return;
      }
      if (!documentFile) {
        setActionError("Envie um arquivo para anexar.");
        setIsSubmitting(false);
        return;
      }

      let storagePath: string | undefined;
      let derivedType = "Arquivo";

      derivedType =
        documentFile.type?.split("/").pop()?.toUpperCase() ||
        documentFile.name.split(".").pop()?.toUpperCase() ||
        "Arquivo";

      const base64 = await fileToBase64(documentFile);
      const directRes = await fetchWithToken(`${apiBase}/api/uploads/direct`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: documentFile.name,
          contentType: documentFile.type || "application/octet-stream",
          path: `documents/${documentForm.clientId}/${Date.now()}-${documentFile.name}`,
          data: base64,
        }),
      });

      if (!directRes.ok) {
        throw new Error("direct upload failed");
      }

      const direct = await directRes.json();
      storagePath = direct.path;

      await fetchWithToken(`${apiBase}/api/uploads/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: storagePath,
          contentType: documentFile.type || "application/octet-stream",
          size: documentFile.size,
          relatedType: "document",
          relatedId: documentForm.clientId,
          description: documentForm.description.trim(),
        }),
      });

      const payload: Record<string, unknown> = {
        clientId: documentForm.clientId.trim(),
        name: documentForm.name.trim(),
        type: derivedType,
        description: documentForm.description.trim(),
        ...(storagePath ? { storagePath } : {}),
      };

      if (editingDocumentId) {
        await fetchWithToken(`${apiBase}/api/documents/${editingDocumentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        await fetchWithToken(`${apiBase}/api/documents`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }
      setDocumentForm({
        clientId: "",
        name: "",
        description: "",
      });
      setDocumentFile(null);
      setEditingDocumentId(null);
      setShowDocumentForm(false);
      setActionMessage(
        editingDocumentId ? "Documento atualizado." : "Documento anexado."
      );
      await loadData();
    } catch {
      setActionError(
        editingDocumentId ? "Não foi possível atualizar o documento." : "Não foi possível anexar o documento."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateCatalogItem = async (event: React.FormEvent) => {
    event.preventDefault();
    setActionError(null);
    setActionMessage(null);
    setCatalogImageError(null);
    setIsSubmitting(true);
    try {
      const totalImages = catalogExistingImages.length + catalogImageFiles.length;
      if (totalImages > 3) {
        setCatalogImageError("Envie no maximo 3 fotos.");
        setIsSubmitting(false);
        return;
      }

      const priceValue = catalogHasNoPrice ? "" : catalogForm.price.trim();
      const priceNumber = priceValue === "" ? undefined : Number(priceValue);
      const materials = catalogForm.materials
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
      const payload: Record<string, unknown> = {
        name: catalogForm.name.trim(),
        type: catalogForm.type,
        status: catalogForm.status,
        description: catalogForm.description.trim(),
      };

      let uploadedImages: Array<{ path: string; size: number; contentType: string }> = [];
      if (catalogImageFiles.length > 0) {
        for (const file of catalogImageFiles) {
          const base64 = await fileToBase64(file);
          const directRes = await fetchWithToken(`${apiBase}/api/uploads/direct`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              filename: file.name,
              contentType: file.type || "application/octet-stream",
              path: `catalog/${catalogForm.type}/${Date.now()}-${file.name}`,
              data: base64,
            }),
          });

          if (!directRes.ok) {
            throw new Error("direct upload failed");
          }

          const direct = await directRes.json();
          uploadedImages.push({
            path: direct.path,
            size: Number(direct.size ?? file.size),
            contentType: file.type || "application/octet-stream",
          });
        }
      }

      payload.category = catalogForm.category.trim();
      payload.price = Number.isFinite(priceNumber ?? NaN) ? priceNumber : undefined;
      payload.materials = materials;
      payload.images = [
        ...catalogExistingImages,
        ...uploadedImages.map((item) => item.path),
      ];

      let createdId = editingCatalogId ?? null;
      if (editingCatalogId) {
        await fetchWithToken(`${apiBase}/api/catalog/${editingCatalogId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        const res = await fetchWithToken(`${apiBase}/api/catalog`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = await res.json();
          createdId = data.id ?? null;
        }
      }

      if (uploadedImages.length > 0 && createdId) {
        await Promise.all(
          uploadedImages.map((item) =>
            fetchWithToken(`${apiBase}/api/uploads/complete`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                path: item.path,
                contentType: item.contentType,
                size: item.size,
                relatedType: "catalog",
                relatedId: createdId,
                description: catalogForm.name.trim(),
                tags: [catalogForm.type],
              }),
            })
          )
        );
      }

      setCatalogForm({
        name: "",
        type: "produto",
        category: "",
        status: "Ativo",
        price: "",
        description: "",
        materials: "",
      });
      setCatalogImageFiles([]);
      setCatalogExistingImages([]);
      setEditingCatalogId(null);
      setShowCatalogForm(false);
      setActionMessage(
        editingCatalogId ? "Item atualizado no catálogo." : "Item cadastrado no catálogo."
      );
      await loadData();
    } catch {
      setActionError(
        editingCatalogId ? "Não foi possível atualizar o item." : "Não foi possível cadastrar o item."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const createCategory = async () => {
    const name = newCategoryName.trim();
    if (!name) return;
    setActionError(null);
    setActionMessage(null);
    setIsSubmitting(true);
    try {
      await fetchWithToken(`${apiBase}/api/catalog`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          type: "categoria",
          status: "Ativo",
        }),
      });
      setNewCategoryName("");
      setActionMessage("Categoria criada.");
      await loadData();
    } catch {
      setActionError("Não foi possível criar a categoria.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateCategory = async () => {
    if (!editingCategoryId) return;
    const name = editingCategoryName.trim();
    if (!name) return;
    setActionError(null);
    setActionMessage(null);
    setIsSubmitting(true);
    try {
      await fetchWithToken(`${apiBase}/api/catalog/${editingCategoryId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      setEditingCategoryId(null);
      setEditingCategoryName("");
      setActionMessage("Categoria atualizada.");
      await loadData();
    } catch {
      setActionError("Não foi possível atualizar a categoria.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteCategory = async (id: string) => {
    if (!window.confirm("Deseja remover esta categoria?")) return;
    setActionError(null);
    setActionMessage(null);
    setIsSubmitting(true);
    try {
      await fetchWithToken(`${apiBase}/api/catalog/${id}`, { method: "DELETE" });
      setActionMessage("Categoria removida.");
      await loadData();
    } catch {
      setActionError("Não foi possível remover a categoria.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const downloadTextFile = (filename: string, content: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportAdminDataCsv = () => {
    const rows: Array<Array<string | number | null | undefined>> = [
      ["tipo", "id", "nome", "categoria", "status", "data"],
      ...clients.map((Client) => [
        "Cliente",
        Client.id,
        formatClientLabel(Client),
        Client.cnpj || Client.endereco || Client.email,
        Client.status,
        Client.updatedAt ?? Client.createdAt,
      ]),
      ...shipments.map((shipment) => [
        "envio",
        shipment.id,
        shipment.code,
        shipment.clientId,
        shipment.status,
        shipment.eta,
      ]),
      ...catalog.map((item) => [
        "catalogo",
        item.id,
        item.name,
        item.category,
        item.status,
        item.updatedAt ?? item.createdAt,
      ]),
    ];

    const csv = buildCsv(rows);
    downloadTextFile(
      `megabox-dados-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      "text/csv;charset=utf-8;"
    );
  };

  const exportReportLeadsCsv = () => {
    if (!analyticsReport) {
      setActionError("Carregue um período para exportar os leads.");
      return;
    }

    const rows: Array<Array<string | number | null | undefined>> = [
      [
        "data_hora",
        "nome",
        "empresa",
        "email",
        "telefone",
        "cnpj",
        "cidade",
        "estado",
        "interesse",
        "pagina",
        "dispositivo",
        "mensagem",
        "anexos",
      ],
      ...reportFormLeads.map((lead) => [
        lead.ts ? new Date(lead.ts).toLocaleString("pt-BR") : "",
        lead.leadName,
        lead.leadCompany,
        lead.leadEmail,
        lead.leadPhone,
        lead.leadCnpj,
        lead.leadCity,
        lead.leadState,
        lead.itemName || lead.itemId || "Não informado",
        lead.page,
        lead.device,
        lead.leadMessage,
        typeof lead.leadAttachmentsCount === "number" ? lead.leadAttachmentsCount : "",
      ]),
    ];

    const csv = buildCsv(rows);
    downloadTextFile(
      `megabox-leads-${analyticsReport.fromDay}-a-${analyticsReport.toDay}.csv`,
      csv,
      "text/csv;charset=utf-8;"
    );
  };

  const exportReportPdf = async () => {
    if (!analyticsReport) {
      setActionError("Carregue um período para exportar o relatório.");
      return;
    }

    setActionError(null);
    setActionMessage(null);
    setReportExporting(true);

    const brandRgb: [number, number, number] = [115, 7, 144];

    const fetchImageAsDataUrl = async (src: string) => {
      const res = await fetch(src);
      if (!res.ok) throw new Error("image fetch failed");
      const blob = await res.blob();
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("image read failed"));
        reader.readAsDataURL(blob);
      });
    };

    try {
      const [{ jsPDF }, autoTableModule] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);
      const autoTable = autoTableModule.default as unknown as (
        doc: InstanceType<typeof jsPDF>,
        options: Record<string, unknown>
      ) => void;

      const doc = new jsPDF({ orientation: "p", unit: "pt", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 40;
      const headerHeight = 76;

      doc.setFillColor(...brandRgb);
      doc.rect(0, 0, pageWidth, headerHeight, "F");

      let logoDataUrl: string | null = null;
      try {
        logoDataUrl = await fetchImageAsDataUrl("/imagens_megabox/logo%20minimalista.png");
      } catch {
        logoDataUrl = null;
      }

      if (logoDataUrl) {
        try {
          doc.addImage(logoDataUrl, "PNG", margin, 16, 44, 44);
        } catch {
          // ignore
        }
      }

      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.text("Relatório do Formulário", margin + 56, 36);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      const generatedLabel = `Período: ${analyticsReport.fromDay} a ${analyticsReport.toDay}  |  Gerado em ${new Date().toLocaleDateString(
        "pt-BR"
      )}`;
      doc.text(generatedLabel, margin + 56, 54);

      doc.setTextColor(29, 24, 36);

      const summaryRows: Array<[string, string]> = [
        ["Formulários enviados", String(reportTotals.quoteFormSubmits)],
        ["Interesses únicos", String(reportInterests.unique)],
        ["Visitantes únicos", String(reportTotals.uniqueVisitors)],
        ["Sessões únicas", String(reportTotals.uniqueSessions)],
        [
          "Visualizações (Home + Catálogo)",
          String(reportTotals.pageViewsHome + reportTotals.pageViewsCatalog),
        ],
      ];

      autoTable(doc, {
        startY: headerHeight + 20,
        head: [["Resumo", "Valor"]],
        body: summaryRows,
        margin: { left: margin, right: margin },
        styles: { fontSize: 9, cellPadding: 6, textColor: [45, 36, 54] },
        headStyles: { fillColor: brandRgb, textColor: [255, 255, 255] },
        columnStyles: {
          1: { halign: "right" },
        },
      });

      const afterSummaryY =
        (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
          ?.finalY ??
        headerHeight + 140;

      const topInterests = reportInterests.rows.slice(0, 20);
      const interestRows = topInterests.map((row) => [
        row.label,
        String(row.count),
        row.pct ? `${row.pct.toFixed(1)}%` : "-",
      ]);

      autoTable(doc, {
        startY: afterSummaryY + 24,
        head: [["Interesse (produto/serviço)", "Qtd", "%"]],
        body: interestRows.length
          ? interestRows
          : [["-", "0", "-"]],
        margin: { left: margin, right: margin },
        styles: { fontSize: 8.5, cellPadding: 6, textColor: [45, 36, 54] },
        headStyles: { fillColor: brandRgb, textColor: [255, 255, 255] },
        columnStyles: {
          1: { halign: "right", cellWidth: 64 },
          2: { halign: "right", cellWidth: 54 },
        },
      });

      const afterInterestsY =
        (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
          ?.finalY ??
        afterSummaryY + 260;

      const pageRows = reportFormByPage.slice(0, 12).map((row) => [
        row.page,
        String(row.count),
        row.pct ? `${row.pct.toFixed(1)}%` : "-",
      ]);

      autoTable(doc, {
        startY: afterInterestsY + 24,
        head: [["Página", "Qtd", "%"]],
        body: pageRows.length ? pageRows : [["-", "0", "-"]],
        margin: { left: margin, right: margin },
        styles: { fontSize: 8, cellPadding: 6, textColor: [45, 36, 54] },
        headStyles: { fillColor: brandRgb, textColor: [255, 255, 255] },
        columnStyles: {
          1: { halign: "right", cellWidth: 64 },
          2: { halign: "right", cellWidth: 54 },
        },
      });

      const afterPagesY =
        (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
          ?.finalY ??
        afterInterestsY + 200;

      const deviceLabel = (value: string) =>
        value === "desktop" ? "Desktop" : value === "mobile" ? "Mobile" : value || "-";

      const deviceRows = reportFormByDevice.map((row) => [
        deviceLabel(row.device),
        String(row.count),
        row.pct ? `${row.pct.toFixed(1)}%` : "-",
      ]);

      autoTable(doc, {
        startY: afterPagesY + 24,
        head: [["Dispositivo", "Qtd", "%"]],
        body: deviceRows.length ? deviceRows : [["-", "0", "-"]],
        margin: { left: margin, right: margin },
        styles: { fontSize: 8, cellPadding: 6, textColor: [45, 36, 54] },
        headStyles: { fillColor: brandRgb, textColor: [255, 255, 255] },
        columnStyles: {
          1: { halign: "right", cellWidth: 64 },
          2: { halign: "right", cellWidth: 54 },
        },
      });

      const afterDevicesY =
        (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
          ?.finalY ??
        afterPagesY + 200;

      const leadsRows = reportFormLeads.slice(0, 200).map((lead) => [
        lead.ts ? new Date(lead.ts).toLocaleString("pt-BR") : "-",
        lead.leadName || "-",
        lead.leadCompany || "-",
        lead.leadEmail || "-",
        lead.leadPhone || "-",
        lead.itemName || lead.itemId || "Não informado",
      ]);

      autoTable(doc, {
        startY: afterDevicesY + 24,
        head: [["Data/Hora", "Nome", "Empresa", "Email", "Telefone", "Interesse"]],
        body: leadsRows.length
          ? leadsRows
          : [["-", "-", "-", "-", "-", "-"]],
        margin: { left: margin, right: margin },
        styles: { fontSize: 7.5, cellPadding: 5, textColor: [45, 36, 54] },
        headStyles: { fillColor: brandRgb, textColor: [255, 255, 255] },
      });

      const pageCount = doc.getNumberOfPages();
      for (let page = 1; page <= pageCount; page += 1) {
        doc.setPage(page);
        doc.setDrawColor(...brandRgb);
        doc.setLineWidth(0.5);
        doc.line(margin, pageHeight - 34, pageWidth - margin, pageHeight - 34);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(107, 98, 117);
        doc.text("Grupo Megabox", margin, pageHeight - 18);
        doc.text(`Página ${page} de ${pageCount}`, pageWidth - margin, pageHeight - 18, {
          align: "right",
        });
      }

      const filename = `megabox-relatorio-${analyticsReport.fromDay}-a-${analyticsReport.toDay}.pdf`;
      doc.save(filename);
      setShowReportExport(false);
    } catch {
      setActionError("Não foi possível exportar o PDF do relatório.");
    } finally {
      setReportExporting(false);
    }
  };


  const startEditShipment = (shipment: Shipment) => {
    setEditingShipmentId(shipment.id);
    setShipmentForm({
      clientId: shipment.clientId ?? "",
      code: shipment.code ?? "",
      eta: shipment.eta ?? "",
      status: shipment.status ?? "",
      description: shipment.description ?? "",
    });
    setShipmentExistingPhotos(Array.isArray(shipment.photos) ? shipment.photos : []);
    setShipmentFiles([]);
    setShipmentPhotoError(null);
    setShipmentExistingDocuments(
      Array.isArray(shipment.documents) ? shipment.documents : []
    );
    setShipmentDocuments([]);
    setShipmentDocumentError(null);
    setShowShipmentForm(true);
  };

  const handleDeleteShipment = async (id: string) => {
    if (!window.confirm("Deseja remover este envio?")) return;
    setActionError(null);
    setActionMessage(null);
    try {
      await fetchWithToken(`${apiBase}/api/shipments/${id}`, { method: "DELETE" });
      setActionMessage("Envio removido.");
      await loadData();
    } catch {
      setActionError("Não foi possível remover o envio.");
    }
  };

  const handleQuickStatusUpdate = async (shipmentId: string, status: string) => {
    if (!status) return;
    setActionError(null);
    setActionMessage(null);
    try {
      await fetchWithToken(`${apiBase}/api/shipments/${shipmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      setShipments((prev) =>
        prev.map((item) => (item.id === shipmentId ? { ...item, status } : item))
      );
      setActionMessage("Status atualizado.");
    } catch {
      setActionError("Não foi possível atualizar o status.");
    }
  };

  const handleIssueResolutionToggle = async (
    shipmentId: string,
    issueId: string,
    resolved: boolean
  ) => {
    if (!shipmentId || !issueId) return;
    setActionError(null);
    setActionMessage(null);
    const key = `${shipmentId}:${issueId}`;
    setIssueUpdatingKey(key);
    try {
      const res = await fetchWithToken(`${apiBase}/api/shipments/${shipmentId}/issues/${issueId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resolved }),
      });
      if (!res.ok) {
        throw new Error("issue update failed");
      }
      setActionMessage(
        resolved
          ? "Reportação marcada como resolvida."
          : "Reportação marcada como pendente."
      );
      await loadData();
    } catch {
      setActionError("Não foi possível atualizar a reportação.");
    } finally {
      setIssueUpdatingKey(null);
    }
  };

  const handleShipmentDocumentDownload = async (doc: ShipmentDocument) => {
    if (!doc?.path) {
      setActionError("Documento sem arquivo associado.");
      return;
    }
    try {
      const res = await fetchWithToken(`${apiBase}/api/uploads/signed-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: doc.path, action: "read" }),
      });
      if (!res.ok) {
        throw new Error("signed read failed");
      }
      const data = await res.json();
      window.open(data.url, "_blank", "noopener");
    } catch {
      setActionError("Não foi possível gerar o link de download.");
    }
  };

  const handleAddShipmentStatus = async () => {
    const trimmed = newShipmentStatus.trim();
    if (!trimmed) return;
    setActionError(null);
    setActionMessage(null);
    setIsSubmitting(true);
    try {
      const res = await fetchWithToken(`${apiBase}/api/shipment-statuses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          isInitial: newShipmentStatusInitial,
          isFinal: newShipmentStatusFinal,
          color: newShipmentStatusColor,
        }),
      });
      if (!res.ok) {
        throw new Error("status create failed");
      }
      const created = await res.json();
      setShipmentStatusItems((prev) => {
        const filtered = prev.filter((item) => item.id !== created.id);
        return [
          ...filtered.map((item) => ({
            ...item,
            ...(created.isInitial ? { isInitial: false } : {}),
            ...(created.isFinal ? { isFinal: false } : {}),
          })),
          {
            id: created.id,
            name: created.name ?? trimmed,
            isInitial: created.isInitial ?? newShipmentStatusInitial,
            isFinal: created.isFinal ?? newShipmentStatusFinal,
            color: created.color ?? newShipmentStatusColor,
          },
        ].sort((a, b) => a.name.localeCompare(b.name));
      });
      setNewShipmentStatus("");
      setNewShipmentStatusInitial(false);
      setNewShipmentStatusFinal(false);
      setNewShipmentStatusColor("#730790");
      setActionMessage("Status adicionado.");
    } catch {
      setActionError("Não foi possível adicionar o status.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteShipmentStatus = async (statusId: string) => {
    if (!window.confirm("Deseja remover este status?")) return;
    setActionError(null);
    setActionMessage(null);
    try {
      await fetchWithToken(`${apiBase}/api/shipment-statuses/${statusId}`, {
        method: "DELETE",
      });
      setShipmentStatusItems((prev) => prev.filter((item) => item.id !== statusId));
      setActionMessage("Status removido.");
    } catch {
      setActionError("Não foi possível remover o status.");
    }
  };

  const handleUpdateShipmentStatus = async () => {
    if (!editingShipmentStatusId) return;
    const trimmed = editingShipmentStatusName.trim();
    if (!trimmed) return;
    setActionError(null);
    setActionMessage(null);
    setIsSubmitting(true);
    try {
      const res = await fetchWithToken(
        `${apiBase}/api/shipment-statuses/${editingShipmentStatusId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: trimmed,
            isInitial: editingShipmentStatusInitial,
            isFinal: editingShipmentStatusFinal,
            color: editingShipmentStatusColor,
          }),
        }
      );
      if (!res.ok) {
        throw new Error("status update failed");
      }
      const updated = await res.json();
      setShipmentStatusItems((prev) =>
        prev
          .map((item) => {
            if (item.id === editingShipmentStatusId) {
              return {
                ...item,
                name: updated.name ?? trimmed,
                isInitial:
                  updated.isInitial ?? (editingShipmentStatusInitial ?? item.isInitial),
                isFinal: updated.isFinal ?? (editingShipmentStatusFinal ?? item.isFinal),
                color: updated.color ?? editingShipmentStatusColor ?? item.color,
              };
            }
            return {
              ...item,
              ...(updated.isInitial ? { isInitial: false } : {}),
              ...(updated.isFinal ? { isFinal: false } : {}),
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      setEditingShipmentStatusId(null);
      setEditingShipmentStatusName("");
      setEditingShipmentStatusInitial(false);
      setEditingShipmentStatusFinal(false);
      setEditingShipmentStatusColor("#730790");
      setActionMessage("Status atualizado.");
    } catch {
      setActionError("Não foi possível atualizar o status.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const startEditDocument = (doc: DocumentItem) => {
    setEditingDocumentId(doc.id);
    setDocumentForm({
      clientId: doc.clientId ?? "",
      name: doc.name ?? "",
      description: doc.description ?? "",
    });
    setDocumentFile(null);
    setShowDocumentForm(true);
  };

  const handleDeleteDocument = async (id: string) => {
    if (!window.confirm("Deseja remover este documento?")) return;
    setActionError(null);
    setActionMessage(null);
    try {
      await fetchWithToken(`${apiBase}/api/documents/${id}`, { method: "DELETE" });
      setActionMessage("Documento removido.");
      await loadData();
    } catch {
      setActionError("Não foi possível remover o documento.");
    }
  };

  const handleDocumentDownload = async (doc: DocumentItem) => {
    if (doc.url) {
      window.open(doc.url, "_blank", "noopener");
      return;
    }
    if (!doc.storagePath) {
      setActionError("Documento sem arquivo associado.");
      return;
    }
    try {
      const res = await fetchWithToken(`${apiBase}/api/uploads/signed-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: doc.storagePath, action: "read" }),
      });
      if (!res.ok) {
        throw new Error("signed read failed");
      }
      const data = await res.json();
      window.open(data.url, "_blank", "noopener");
    } catch {
      setActionError("Não foi possível gerar o link de download.");
    }
  };

  const startEditCatalogItem = (item: CatalogItem) => {
    setEditingCatalogId(item.id);
    setCatalogForm({
      name: item.name ?? "",
      type: item.type ?? "produto",
      category: item.category ?? "",
      status: item.status ?? "Ativo",
      price: item.price ? String(item.price) : "",
      description: item.description ?? "",
      materials: Array.isArray(item.materials) ? item.materials.join(", ") : "",
    });
    setCatalogExistingImages(Array.isArray(item.images) ? item.images : []);
    setCatalogImageFiles([]);
    setCatalogImageError(null);
    setCatalogHasNoPrice(!item.price);
    setShowCatalogForm(true);
  };

  const handleDeleteCatalogItem = async (id: string) => {
    if (!window.confirm("Deseja remover este item do catálogo?")) return;
    setActionError(null);
    setActionMessage(null);
    try {
      await fetchWithToken(`${apiBase}/api/catalog/${id}`, { method: "DELETE" });
      setActionMessage("Item removido do catálogo.");
      await loadData();
    } catch {
      setActionError("Não foi possível remover o item.");
    }
  };

  const startEditClient = (Client: Client) => {
    setEditingClientId(Client.id);
    setClientForm({
      responsavel: Client.responsavel ?? Client.name ?? "",
      email: Client.email ?? "",
      razaoSocial: Client.razaoSocial ?? Client.company ?? "",
      cnpj: Client.cnpj ?? "",
      endereco: Client.endereco ?? Client.city ?? "",
      telefone: Client.telefone ?? Client.phone ?? "",
      status: Client.status ?? "Ativo",
      notes: Client.notes ?? "",
    });
    setShowClientForm(true);
  };

  const handleSaveClient = async (event: React.FormEvent) => {
    event.preventDefault();
    setActionError(null);
    setActionMessage(null);
    setIsSubmitting(true);
    try {
      if (editingClientId) {
        await fetchWithToken(`${apiBase}/api/clients/${editingClientId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            responsavel: clientForm.responsavel.trim(),
            email: clientForm.email.trim(),
            razaoSocial: clientForm.razaoSocial.trim(),
            cnpj: clientForm.cnpj.trim(),
            endereco: clientForm.endereco.trim(),
            telefone: clientForm.telefone.trim(),
            status: clientForm.status,
            notes: clientForm.notes.trim(),
          }),
        });
        setActionMessage("Cliente atualizado.");
        setEditingClientId(null);
        setShowClientForm(false);
      } else {
        if (
          !clientForm.responsavel.trim() ||
          !clientForm.email.trim() ||
          !clientForm.razaoSocial.trim() ||
          !clientForm.cnpj.trim() ||
          !clientForm.endereco.trim() ||
          !clientForm.telefone.trim()
        ) {
          setActionError(
            "Informe responsavel, razao social, CNPJ, endereco, telefone e e-mail."
          );
          return;
        }
        const res = await fetchWithToken(`${apiBase}/api/clients/manual`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            responsavel: clientForm.responsavel.trim(),
            email: clientForm.email.trim(),
            razaoSocial: clientForm.razaoSocial.trim(),
            cnpj: clientForm.cnpj.trim(),
            endereco: clientForm.endereco.trim(),
            telefone: clientForm.telefone.trim(),
            status: clientForm.status,
            notes: clientForm.notes.trim(),
          }),
        });
        if (!res.ok) {
          let message = "Não foi possível gerar o link.";
          try {
            const data = await res.json();
            if (data?.message) message = data.message;
          } catch {
            // ignore
          }
          throw new Error(message);
        }
        const data = await res.json();
        setClientPasswordLink(data?.passwordLink ?? null);
        setActionMessage("Link de definicao de senha gerado.");
      }
      await loadData();
    } catch (err) {
      if (err instanceof Error && err.message) {
        setActionError(err.message);
        return;
      }
      setActionError(
        editingClientId
          ? "Não foi possível atualizar o cliente."
          : "Não foi possível gerar o link."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeactivateClient = async (clientId: string) => {
    if (!window.confirm("Deseja desativar este Cliente?")) return;
    setActionError(null);
    setActionMessage(null);
    try {
      await fetchWithToken(`${apiBase}/api/clients/${clientId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Inativo" }),
      });
      setActionMessage("Cliente desativado.");
      await loadData();
    } catch {
      setActionError("Não foi possível desativar o cliente.");
    }
  };

  const handleDeleteClient = async (clientId: string) => {
    if (!window.confirm("Deseja remover este Cliente?")) return;
    setActionError(null);
    setActionMessage(null);
    try {
      await fetchWithToken(`${apiBase}/api/clients/${clientId}`, { method: "DELETE" });
      setActionMessage("Cliente removido.");
      await loadData();
    } catch {
      setActionError("Não foi possível remover o cliente.");
    }
  };


  const renderHeader = (title: string, subtitle: string) => (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
          {title}
        </p>
        <h1 className="font-display text-3xl text-[#1d1824]">{title}</h1>
        <p className="text-sm text-[#5a5263]">{subtitle}</p>
      </div>
      <div className="hidden flex-col gap-3 sm:flex-row sm:flex-nowrap sm:items-center sm:justify-end md:flex">
        {activeTab === "Envios" ? (
          <>
            <button
              type="button"
              onClick={() => {
                setEditingShipmentId(null);
                setShipmentForm({
                  clientId: "",
                  code: generateShipmentCode(),
                  eta: "",
                  status: initialShipmentStatus || availableShipmentStatuses[0] || "",
                  description: "",
                });
                setShipmentFiles([]);
                setShipmentExistingPhotos([]);
                setShipmentPhotoError(null);
                setShipmentDocuments([]);
                setShipmentExistingDocuments([]);
                setShipmentDocumentError(null);
                setShowShipmentForm((prev) => !prev);
              }}
              className="rounded-full bg-[#730790] px-5 py-3 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-lg shadow-[#730790]/30 transition hover:-translate-y-0.5 hover:bg-[#5c0576]"
            >
              Registrar envio
            </button>
          </>
        ) : null}
        {activeTab === "Clientes" ? (
          <>
            <button
              type="button"
              onClick={() => {
                setEditingClientId(null);
                setClientForm({
                  responsavel: "",
                  email: "",
                  razaoSocial: "",
                  cnpj: "",
                  endereco: "",
                  telefone: "",
                  status: "Ativo",
                  notes: "",
                });
                setClientPasswordLink(null);
                setShowClientForm(true);
              }}
              className="rounded-full bg-[#730790] px-5 py-3 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-lg shadow-[#730790]/30 transition hover:-translate-y-0.5 hover:bg-[#5c0576]"
            >
              Registrar manualmente
            </button>
            <button
              type="button"
              onClick={() => setShowClientDirectory(true)}
              className="rounded-full border border-[#730790]/25 bg-white/80 px-5 py-3 text-xs font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
            >
              Todos os clientes
            </button>
          </>
        ) : null}
        {activeTab === "Produtos e Serviços" ? (
          <>
            <button
              type="button"
              onClick={() => {
                setEditingCatalogId(null);
                setCatalogForm({
                  name: "",
                  type: "produto",
                  category: "",
                  status: "Ativo",
                  price: "",
                  description: "",
                  materials: "",
                });
                setCatalogImageFiles([]);
                setCatalogExistingImages([]);
                setCatalogImageError(null);
                setCatalogHasNoPrice(false);
                setShowCatalogForm(true);
              }}
              className="whitespace-nowrap rounded-full bg-[#730790] px-5 py-3 text-xs font-semibold uppercase tracking-[0.25em] text-white shadow-lg shadow-[#730790]/30 transition hover:-translate-y-0.5 hover:bg-[#5c0576]"
            >
              Criar novo +
            </button>
            <button
              type="button"
              onClick={() => setShowCategoryManager(true)}
              className="whitespace-nowrap rounded-full border border-[#730790]/25 bg-white/80 px-5 py-3 text-xs font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
            >
              Gerenciar categorias
            </button>
            <Link
              href="/catalogo"
              target="_blank"
              rel="noopener noreferrer"
              className="whitespace-nowrap rounded-full border border-[#730790]/25 bg-white/80 px-5 py-3 text-xs font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
            >
              Acessar catálogo
            </Link>
          </>
        ) : null}
        {activeTab === "Relatórios" ? (
          <>
            <button
              type="button"
              onClick={() => setShowReportExport(true)}
              className="rounded-full border border-[#730790]/25 bg-white/80 px-5 py-3 text-xs font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
            >
              Exportar PDF
            </button>
            <button
              type="button"
              onClick={exportReportLeadsCsv}
              className="rounded-full border border-[#730790]/25 bg-white/80 px-5 py-3 text-xs font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
            >
              Exportar leads (CSV)
            </button>
          </>
        ) : null}
        {activeTab === "Mapa de Calor" ? (
          <button
            type="button"
            onClick={openHeatmapViewer}
            className="rounded-full border border-[#730790]/25 bg-white/80 px-5 py-3 text-xs font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
          >
            Visualizar mapa
          </button>
        ) : null}
      </div>
    </div>
  );

  const renderFeedback = () => (
    <>
      {actionError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-600">
          {actionError}
        </div>
      ) : null}
      {actionMessage ? (
        <div className="rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-xs font-semibold text-green-700">
          {actionMessage}
        </div>
      ) : null}
    </>
  );

  const mobileQuickActions = useMemo(() => {
    if (activeTab === "Envios") {
      return [
        {
          id: "shipment_new",
          label: "Registrar envio",
          onClick: () => {
            setEditingShipmentId(null);
            setShipmentForm({
              clientId: "",
              code: generateShipmentCode(),
              eta: "",
              status: initialShipmentStatus || availableShipmentStatuses[0] || "",
              description: "",
            });
            setShipmentFiles([]);
            setShipmentExistingPhotos([]);
            setShipmentPhotoError(null);
            setShipmentDocuments([]);
            setShipmentExistingDocuments([]);
            setShipmentDocumentError(null);
            setShowShipmentForm(true);
          },
        },
        {
          id: "shipment_status",
          label: "Gerenciar status",
          onClick: () => setShowStatusManager(true),
        },
        {
          id: "shipments_all",
          label: "Ver todos os envios",
          onClick: () => {
            try {
              shipmentsListRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              });
            } catch {
              // ignore
            }
          },
        },
      ] as const;
    }

    if (activeTab === "Clientes") {
      return [
        {
          id: "client_manual",
          label: "Registrar manualmente",
          onClick: () => {
            setEditingClientId(null);
            setClientForm({
              responsavel: "",
              email: "",
              razaoSocial: "",
              cnpj: "",
              endereco: "",
              telefone: "",
              status: "Ativo",
              notes: "",
            });
            setClientPasswordLink(null);
            setShowClientForm(true);
          },
        },
        {
          id: "client_all",
          label: "Todos os clientes",
          onClick: () => setShowClientDirectory(true),
        },
      ] as const;
    }

    if (activeTab === "Usuários") {
      return [
        {
          id: "users_refresh",
          label: "Atualizar lista",
          onClick: () => loadManagedUsers(),
        },
      ] as const;
    }

    if (activeTab === "Produtos e Serviços") {
      return [
        {
          id: "catalog_new",
          label: "Criar novo +",
          onClick: () => {
            setEditingCatalogId(null);
            setCatalogForm({
              name: "",
              type: "produto",
              category: "",
              status: "Ativo",
              price: "",
              description: "",
              materials: "",
            });
            setCatalogImageFiles([]);
            setCatalogExistingImages([]);
            setCatalogImageError(null);
            setCatalogHasNoPrice(false);
            setShowCatalogForm(true);
          },
        },
        {
          id: "catalog_categories",
          label: "Gerenciar categorias",
          onClick: () => setShowCategoryManager(true),
        },
        {
          id: "catalog_open",
          label: "Acessar catálogo",
          onClick: () => window.open("/catalogo", "_blank", "noopener"),
        },
      ] as const;
    }

    if (activeTab === "Relatórios") {
      return [
        { id: "reports_refresh", label: "Atualizar", onClick: () => loadAnalytics() },
        { id: "reports_export", label: "Exportar PDF", onClick: () => setShowReportExport(true) },
      ] as const;
    }

    return [] as const;
  }, [
    activeTab,
    availableShipmentStatuses,
    generateShipmentCode,
    initialShipmentStatus,
    loadAnalytics,
    loadManagedUsers,
  ]);

  return (
    <div className="mesh-bg min-h-screen">
      <header className="mx-auto hidden w-full max-w-7xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 md:flex xl:max-w-[1400px] xl:px-10">
        <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
          <Link href="/" className="flex items-center gap-3">
            <Image
              src="/imagens_megabox/logo%20minimalista.png"
              alt="Grupo Megabox"
              width={48}
              height={48}
              className="h-12 w-12"
            />
            <div className="text-left">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                {isAdmin ? "Painel Administrativo" : "Painel do Vendedor"}
              </p>
              <p className="text-[11px] text-[#5f5668]">
                {isAdmin ? "Gestão centralizada" : "Operação comercial"}
              </p>
            </div>
          </Link>
        </div>
        <div className="flex w-full flex-wrap items-center justify-end gap-3 text-[11px] font-semibold uppercase tracking-[0.25em] text-[#5f5668] sm:w-auto">
          <button
            type="button"
            aria-label="Alternar tema"
            aria-pressed={theme === "dark"}
            onClick={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
            className={`relative inline-flex h-10 w-24 items-center rounded-full border shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[#730790]/30 ${
              theme === "dark"
                ? "border-white/10 bg-[#1b1622]"
                : "border-[#730790]/20 bg-white/80"
            }`}
          >
            <span
              className={`absolute left-3 flex h-5 w-5 items-center justify-center transition ${
                theme === "dark" ? "text-white/40" : "text-[#f6b93b]"
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                <path d="M12 3.5a.75.75 0 0 1 .75.75V6a.75.75 0 0 1-1.5 0V4.25A.75.75 0 0 1 12 3.5Zm0 14.5a.75.75 0 0 1 .75.75V20a.75.75 0 0 1-1.5 0v-1.75A.75.75 0 0 1 12 18Zm8.5-6a.75.75 0 0 1-.75.75H18a.75.75 0 0 1 0-1.5h1.75a.75.75 0 0 1 .75.75Zm-14.5 0a.75.75 0 0 1-.75.75H3.5a.75.75 0 0 1 0-1.5h1.75a.75.75 0 0 1 .75.75Zm10.9-5.15a.75.75 0 0 1 1.06 0l1.24 1.24a.75.75 0 1 1-1.06 1.06l-1.24-1.24a.75.75 0 0 1 0-1.06Zm-9.46 9.46a.75.75 0 0 1 1.06 0l1.24 1.24a.75.75 0 1 1-1.06 1.06l-1.24-1.24a.75.75 0 0 1 0-1.06Zm12.7 1.06a.75.75 0 0 1 0-1.06l1.24-1.24a.75.75 0 1 1 1.06 1.06l-1.24 1.24a.75.75 0 0 1-1.06 0ZM7.6 6.84a.75.75 0 0 1 0 1.06L6.36 9.14a.75.75 0 1 1-1.06-1.06l1.24-1.24a.75.75 0 0 1 1.06 0ZM12 8.25a3.75 3.75 0 1 1 0 7.5 3.75 3.75 0 0 1 0-7.5Z" />
              </svg>
            </span>
            <span
              className={`absolute right-3 flex h-5 w-5 items-center justify-center transition ${
                theme === "dark" ? "text-[#f6b93b]" : "text-[#1d1824]/40"
              }`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                <path d="M21 14.5A7.5 7.5 0 0 1 9.5 3a1 1 0 0 0-1.1 1.34A8.5 8.5 0 1 0 20.66 15.6a1 1 0 0 0 .34-1.1Z" />
              </svg>
            </span>
            <span
              className={`absolute top-1 inline-flex h-8 w-8 items-center justify-center rounded-full shadow-md transition-transform ${
                theme === "dark"
                  ? "translate-x-[3.25rem] border border-white/10 bg-[#2a2235]"
                  : "translate-x-1 border border-[#730790]/10 bg-white"
              }`}
            />
          </button>
          <button
            type="button"
            onClick={() => signOutUser()}
            className="rounded-full border border-[#730790]/20 bg-white/80 px-4 py-2 text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
          >
            Sair
          </button>
        </div>
      </header>

      <main
        className={`mx-auto grid w-full max-w-7xl gap-8 px-4 pt-6 pb-20 sm:px-6 md:pt-0 md:pb-16 xl:max-w-[1400px] xl:px-10 ${
          isNavCollapsed ? "md:grid-cols-[96px_1fr]" : "md:grid-cols-[280px_1fr]"
        }`}
      >
        <aside className="hidden space-y-4 md:block">
          <div
            className={`rounded-3xl border border-white/70 bg-white/90 shadow-lg shadow-[#2f173f]/10 ${
              isNavCollapsed ? "p-3" : "p-5"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p
                className={`text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790] ${
                  isNavCollapsed ? "sr-only" : ""
                }`}
              >
                Navegacao
              </p>
              <button
                type="button"
                onClick={() => setIsNavCollapsed((prev) => !prev)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#730790]/15 bg-white/80 text-[#730790] transition hover:border-[#730790]/40 hover:bg-[#730790]/5"
                aria-label={isNavCollapsed ? "Expandir navegacao" : "Recolher navegacao"}
                title={isNavCollapsed ? "Expandir" : "Recolher"}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
                  <path
                    d={
                      isNavCollapsed
                        ? "M9 6l6 6-6 6"
                        : "M15 6l-6 6 6 6"
                    }
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
            <nav className="mt-4 flex flex-col gap-2 text-xs font-semibold uppercase tracking-wide text-[#5f5668]">
              {navItems.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setActiveTab(item)}
                  title={isNavCollapsed ? item : undefined}
                  className={`rounded-2xl transition ${
                    isNavCollapsed ? "px-3 py-3 text-center" : "px-4 py-3 text-left"
                  } ${
                    activeTab === item
                      ? "bg-[#730790] text-white shadow-lg shadow-[#730790]/30"
                      : "border border-[#730790]/15 bg-white/80 hover:border-[#730790]/50"
                  }`}
                >
                  <span
                    className={`flex items-center gap-3 ${
                      isNavCollapsed ? "justify-center" : ""
                    }`}
                  >
                    <NavIcon
                      path={navIconPaths[item]}
                      className={`h-4 w-4 ${
                        activeTab === item ? "text-white" : "text-[#730790]"
                      }`}
                    />
                    {!isNavCollapsed ? <span>{item}</span> : null}
                  </span>
                </button>
              ))}
            </nav>
          </div>
        </aside>

        <section className="space-y-8">
          {isAdmin && activeTab === "Usuários" && (
            <>
              {renderHeader(
                "Usuários",
                "Crie contas, defina tipos de usuário e ative/inative acessos."
              )}
              {renderFeedback()}

              {managedUsersError ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                  {managedUsersError}
                </div>
              ) : null}

              <div className="grid gap-6 xl:grid-cols-2">
                <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
                  <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                    Criar usuário
                  </h2>
                  <p className="mt-2 text-sm text-[#5f5668]">
                    Cadastre um novo usuário e já aplique o tipo e o status de acesso.
                  </p>

                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <label className="flex flex-col gap-2 text-xs text-[#5f5668]">
                      Nome (opcional)
                      <input
                        value={newUserDisplayName}
                        onChange={(event) => setNewUserDisplayName(event.target.value)}
                        placeholder="Nome do usuário"
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                      />
                    </label>
                    <label className="flex flex-col gap-2 text-xs text-[#5f5668]">
                      E-mail
                      <input
                        type="email"
                        value={newUserEmail}
                        onChange={(event) => setNewUserEmail(event.target.value)}
                        placeholder="usuario@grupomegabox.com.br"
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                      />
                    </label>
                    <label className="flex flex-col gap-2 text-xs text-[#5f5668]">
                      Senha inicial
                      <input
                        type="password"
                        value={newUserPassword}
                        onChange={(event) => setNewUserPassword(event.target.value)}
                        placeholder="Minimo 6 caracteres"
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                      />
                    </label>
                    <label className="flex flex-col gap-2 text-xs text-[#5f5668]">
                      Tipo
                      <select
                        value={newUserRole}
                        onChange={(event) =>
                          setNewUserRole(event.target.value as "admin" | "seller" | "client")
                        }
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                      >
                        <option value="admin">Administrador</option>
                        <option value="seller">Vendedor</option>
                        <option value="client">Cliente</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-2 text-xs text-[#5f5668] sm:col-span-2">
                      Acesso
                      <select
                        value={newUserAccess}
                        onChange={(event) =>
                          setNewUserAccess(event.target.value as "active" | "inactive")
                        }
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                      >
                        <option value="active">Ativo</option>
                        <option value="inactive">Inativo</option>
                      </select>
                    </label>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={createManagedUser}
                      disabled={newUserSubmitting}
                      className="rounded-full bg-[#730790] px-6 py-3 text-[10px] font-semibold uppercase tracking-[0.25em] text-white shadow-lg shadow-[#730790]/30 transition hover:-translate-y-0.5 hover:bg-[#5c0576] disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {newUserSubmitting ? "Criando..." : "Criar usuário"}
                    </button>
                  </div>
                </div>

              </div>

              <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                      Usuários cadastrados
                    </h2>
                    <p className="mt-2 text-sm text-[#5f5668]">
                      {managedUsersLoading
                        ? "Carregando..."
                        : `${managedUsers.length} usuário(s) encontrado(s).`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => loadManagedUsers()}
                    disabled={managedUsersLoading}
                    className="rounded-full border border-[#730790]/25 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790] transition hover:border-[#730790]/50 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    Atualizar
                  </button>
                </div>

                <div className="mt-4 overflow-hidden rounded-3xl border border-[#730790]/10 bg-white/80">
                  <div className="max-h-[460px] overflow-auto">
                    {managedUsersLoading ? (
                      <p className="p-4 text-xs text-[#6b6275]">Carregando usuários...</p>
                    ) : managedUsers.length ? (
                      <table className="w-full text-left text-xs text-[#5f5668]">
                        <thead className="sticky top-0 bg-white/95">
                          <tr>
                            <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                              E-mail
                            </th>
                            <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                              Tipo
                            </th>
                            <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                              Acesso
                            </th>
                            <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                              UID
                            </th>
                            <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                              Criado em
                            </th>
                            <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                              Ações
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {managedUsers.map((user) => {
                            const isSelected = selectedManagedUserUid === user.uid;
                            return (
                              <tr
                                key={user.uid}
                                className={`border-t border-[#730790]/10 ${isSelected ? "bg-[#730790]/5" : ""}`}
                              >
                                <td className="px-4 py-3 font-semibold text-[#2b2334]">
                                  {user.email || "-"}
                                </td>
                                <td className="px-4 py-3">{formatUserRole(user.role)}</td>
                                <td className="px-4 py-3">{user.disabled ? "Inativo" : "Ativo"}</td>
                                <td className="px-4 py-3 font-mono text-[11px] text-[#5f5668]">
                                  {user.uid}
                                </td>
                                <td className="px-4 py-3">{formatDate(user.createdAt)}</td>
                                <td className="px-4 py-3">
                                  <button
                                    type="button"
                                    onClick={() => openManagedUserEditor(user)}
                                    className="rounded-full border border-[#730790]/25 bg-white/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790] transition hover:border-[#730790]/50"
                                  >
                                    {isSelected ? "Selecionado" : "Detalhes"}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    ) : (
                      <p className="p-4 text-xs text-[#6b6275]">
                        Nenhum usuário encontrado.
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-5 rounded-3xl border border-[#730790]/10 bg-white/85 p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-[0.25em] text-[#730790]">
                        Detalhes do usuário
                      </h3>
                      <p className="mt-2 text-xs text-[#5f5668]">
                        Selecione um usuário para ver detalhes e editar informações.
                      </p>
                    </div>
                    {selectedManagedUser ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedManagedUserUid(null);
                          setManagedUserForm({
                            displayName: "",
                            email: "",
                            role: "seller",
                            access: "active",
                            password: "",
                          });
                        }}
                        className="rounded-full border border-[#730790]/25 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790] transition hover:border-[#730790]/50"
                      >
                        Limpar seleção
                      </button>
                    ) : null}
                  </div>

                  {selectedManagedUser ? (
                    <div className="mt-5 grid gap-5">
                      <div className="grid gap-3 rounded-2xl border border-[#730790]/10 bg-white/80 p-4 text-xs text-[#5f5668] sm:grid-cols-2 lg:grid-cols-4">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                            UID
                          </p>
                          <p className="mt-1 font-mono text-[11px] text-[#2b2334]">{selectedManagedUser.uid}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                            Criado em
                          </p>
                          <p className="mt-1 text-[#2b2334]">{formatDate(selectedManagedUser.createdAt)}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                            Ultimo acesso
                          </p>
                          <p className="mt-1 text-[#2b2334]">
                            {formatDate(selectedManagedUser.lastSignInAt)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                            Tipo atual
                          </p>
                          <p className="mt-1 text-[#2b2334]">{formatUserRole(selectedManagedUser.role)}</p>
                        </div>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <label className="flex flex-col gap-2 text-xs text-[#5f5668]">
                          Nome
                          <input
                            value={managedUserForm.displayName}
                            onChange={(event) =>
                              setManagedUserForm((prev) => ({
                                ...prev,
                                displayName: event.target.value,
                              }))
                            }
                            placeholder="Nome do usuário"
                            className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                          />
                        </label>
                        <label className="flex flex-col gap-2 text-xs text-[#5f5668]">
                          E-mail
                          <input
                            type="email"
                            value={managedUserForm.email}
                            onChange={(event) =>
                              setManagedUserForm((prev) => ({
                                ...prev,
                                email: event.target.value,
                              }))
                            }
                            placeholder="usuario@grupomegabox.com.br"
                            className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                          />
                        </label>
                        <label className="flex flex-col gap-2 text-xs text-[#5f5668]">
                          Tipo
                          <select
                            value={managedUserForm.role}
                            onChange={(event) =>
                              setManagedUserForm((prev) => ({
                                ...prev,
                                role: event.target.value as "admin" | "seller" | "client",
                              }))
                            }
                            className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                          >
                            <option value="admin">Administrador</option>
                            <option value="seller">Vendedor</option>
                            <option value="client">Cliente</option>
                          </select>
                        </label>
                        <label className="flex flex-col gap-2 text-xs text-[#5f5668]">
                          Acesso
                          <select
                            value={managedUserForm.access}
                            onChange={(event) =>
                              setManagedUserForm((prev) => ({
                                ...prev,
                                access: event.target.value as "active" | "inactive",
                              }))
                            }
                            className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                          >
                            <option value="active">Ativo</option>
                            <option value="inactive">Inativo</option>
                          </select>
                        </label>
                        <label className="flex flex-col gap-2 text-xs text-[#5f5668] sm:col-span-2">
                          Nova senha (opcional)
                          <input
                            type="password"
                            value={managedUserForm.password}
                            onChange={(event) =>
                              setManagedUserForm((prev) => ({
                                ...prev,
                                password: event.target.value,
                              }))
                            }
                            placeholder="Minimo 6 caracteres"
                            className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={saveManagedUser}
                          disabled={managedUserSubmitting}
                          className="rounded-full bg-[#730790] px-6 py-3 text-[10px] font-semibold uppercase tracking-[0.25em] text-white shadow-lg shadow-[#730790]/30 transition hover:-translate-y-0.5 hover:bg-[#5c0576] disabled:cursor-not-allowed disabled:opacity-70"
                        >
                          {managedUserSubmitting ? "Salvando..." : "Salvar alterações"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-5 rounded-2xl border border-[#730790]/10 bg-white/80 px-4 py-4 text-xs text-[#6b6275]">
                      Nenhum usuário selecionado.
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
          {activeTab === "Envios" && (
            <>
              {renderHeader(
                "Envios",
                "Acompanhe entregas, prazos e status em tempo real."
              )}
              {renderFeedback()}
              {showShipmentForm ? (
                <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 sm:items-center">
                  <div className="w-full max-w-5xl max-h-[92svh] overflow-hidden rounded-3xl border border-white/70 bg-white/95 shadow-2xl shadow-black/20">
                    <div className="flex max-h-[92svh] flex-col">
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#730790]/10 px-4 py-5 sm:px-6">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                            {editingShipmentId ? "Editar envio" : "Novo envio"}
                          </p>
                          <p className="mt-2 text-sm text-[#5f5668]">
                            Registre fotos e documentos para o cliente acompanhar no portal.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowShipmentForm(false)}
                          className="rounded-full border border-[#730790]/25 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
                        >
                          Fechar
                        </button>
                      </div>

                      <form
                        onSubmit={handleCreateShipment}
                        className="flex-1 overflow-y-auto px-4 py-6 text-xs text-[#5f5668] sm:px-6"
                      >
                        <div className="grid gap-4 md:grid-cols-2">
                    <label className="flex flex-col gap-2">
                      <span className="flex items-center justify-between gap-2">
                        <span>Cliente</span>
                      </span>
                      <select
                        value={shipmentForm.clientId}
                        onChange={(event) =>
                          setShipmentForm((prev) => ({
                            ...prev,
                            clientId: event.target.value,
                          }))
                        }
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                        required
                      >
                        <option value="">Selecione um Cliente</option>
                        {clients.map((Client) => (
                          <option key={Client.id} value={Client.id}>
                            {formatClientLabel(Client)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-2">
                      Codigo do envio
                      <input
                        value={shipmentForm.code}
                        readOnly
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                        required
                      />
                    </label>
                    <label className="flex flex-col gap-2">
                      Entrega estimada
                      <input
                        value={shipmentForm.eta}
                        onChange={(event) =>
                          setShipmentForm((prev) => ({
                            ...prev,
                            eta: maskDateInput(event.target.value),
                          }))
                        }
                        placeholder="dd/mm/aaaa"
                        inputMode="numeric"
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                        required
                      />
                    </label>
                    <label className="flex flex-col gap-2">
                      Status
                      <select
                        value={shipmentForm.status}
                        onChange={(event) =>
                          setShipmentForm((prev) => ({
                            ...prev,
                            status: event.target.value,
                          }))
                        }
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                        disabled={!availableShipmentStatuses.length}
                      >
                        {!availableShipmentStatuses.length ? (
                          <option value="">Cadastre um status primeiro</option>
                        ) : null}
                        {shipmentForm.status &&
                        !availableShipmentStatuses.includes(shipmentForm.status) ? (
                          <option value={shipmentForm.status}>
                            {shipmentForm.status} (atual)
                          </option>
                        ) : null}
                        {availableShipmentStatuses.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-2 md:col-span-2">
                      Descricao
                      <textarea
                        value={shipmentForm.description}
                        onChange={(event) =>
                          setShipmentForm((prev) => ({
                            ...prev,
                            description: event.target.value,
                          }))
                        }
                        className="min-h-[100px] rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                      />
                    </label>
                    <div className="flex flex-col gap-3 md:col-span-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                          Fotos do envio (maximo 3)
                        </span>
                        <span className="text-[11px] text-[#5f5668]">
                          Total: {shipmentExistingPhotos.length + shipmentFiles.length}/3
                        </span>
                      </div>

                      {shipmentExistingPhotos.length > 0 || shipmentFiles.length > 0 ? (
                        <div className="grid gap-3 sm:grid-cols-3">
                          {shipmentExistingPhotos.map((path) => {
                            const src = path.startsWith("http")
                              ? path
                              : shipmentPhotoUrls[path];
                            return (
                              <div
                                key={path}
                                className="group relative h-28 overflow-hidden rounded-2xl border border-[#730790]/15 bg-[#f4f0f8]"
                              >
                                {src ? (
                                  <Image
                                    src={src}
                                    alt="Foto do envio"
                                    fill
                                    className="object-cover"
                                  />
                                ) : (
                                  <div className="h-full w-full animate-pulse bg-[#730790]/10" />
                                )}
                                <span className="absolute left-2 top-2 rounded-full bg-white/80 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                                  Existente
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setShipmentExistingPhotos((prev) =>
                                      prev.filter((item) => item !== path)
                                    )
                                  }
                                  className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100"
                                  aria-label="Remover foto existente"
                                >
                                  <svg
                                    viewBox="0 0 24 24"
                                    className="h-4 w-4"
                                    fill="none"
                                  >
                                    <path
                                      d="M6 6l12 12M18 6L6 18"
                                      stroke="currentColor"
                                      strokeWidth="1.8"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                    />
                                  </svg>
                                </button>
                              </div>
                            );
                          })}

                          {shipmentFiles.map((file, index) => {
                            const preview = shipmentPhotoPreviews[index];
                            return (
                              <div
                                key={`${file.name}-${index}`}
                                className="group relative h-28 overflow-hidden rounded-2xl border border-[#730790]/15 bg-[#f4f0f8]"
                              >
                                {preview ? (
                                  <Image
                                    src={preview}
                                    alt={file.name}
                                    fill
                                    className="object-cover"
                                  />
                                ) : (
                                  <div className="h-full w-full animate-pulse bg-[#730790]/10" />
                                )}
                                <span className="absolute left-2 top-2 rounded-full bg-white/80 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                                  Nova
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setShipmentFiles((prev) =>
                                      prev.filter((_, idx) => idx !== index)
                                    )
                                  }
                                  className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100"
                                  aria-label="Remover foto selecionada"
                                >
                                  <svg
                                    viewBox="0 0 24 24"
                                    className="h-4 w-4"
                                    fill="none"
                                  >
                                    <path
                                      d="M6 6l12 12M18 6L6 18"
                                      stroke="currentColor"
                                      strokeWidth="1.8"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                    />
                                  </svg>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      ) : null}

                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={
                          shipmentExistingPhotos.length + shipmentFiles.length >= 3
                        }
                        onChange={(event) => {
                          const files = Array.from(event.target.files ?? []);
                          const availableSlots = Math.max(
                            0,
                            3 - shipmentExistingPhotos.length - shipmentFiles.length
                          );
                          const limited = files.slice(0, availableSlots);
                          if (files.length > availableSlots) {
                            setShipmentPhotoError("Limite de 3 fotos atingido.");
                          } else {
                            setShipmentPhotoError(null);
                          }
                          if (limited.length > 0) {
                            setShipmentFiles((prev) => [...prev, ...limited]);
                          }
                          event.target.value = "";
                        }}
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334] file:mr-3 file:rounded-full file:border-0 file:bg-[#730790]/10 file:px-4 file:py-2 file:text-xs file:font-semibold file:uppercase file:tracking-[0.2em] file:text-[#730790] disabled:cursor-not-allowed disabled:opacity-60"
                      />

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#5f5668]">
                        {shipmentExistingPhotos.length > 0 ? (
                          <span>Existentes: {shipmentExistingPhotos.length}</span>
                        ) : null}
                        {shipmentFiles.length > 0 ? (
                          <span>Novas: {shipmentFiles.length}</span>
                        ) : null}
                        {shipmentFiles.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              setShipmentFiles([]);
                              setShipmentPhotoError(null);
                            }}
                            className="rounded-full border border-[#730790]/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                          >
                            Limpar novas
                          </button>
                        ) : null}
                      </div>

                      {shipmentPhotoError ? (
                        <p className="text-[11px] font-semibold text-red-600">
                          {shipmentPhotoError}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-col gap-2 md:col-span-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>Documentos do envio (maximo 10)</span>
                        <button
                          type="button"
                          onClick={() => {
                            const total =
                              shipmentExistingDocuments.length + shipmentDocuments.length;
                            if (total >= 10) {
                              setShipmentDocumentError("Limite de 10 documentos atingido.");
                              return;
                            }
                            setShipmentDocuments((prev) => [
                              ...prev,
                              { name: "", file: null },
                            ]);
                            setShipmentDocumentError(null);
                          }}
                          className="rounded-full border border-[#730790]/25 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                        >
                          Adicionar documento
                        </button>
                      </div>
                      {shipmentExistingDocuments.length > 0 ? (
                        <div className="mt-2 grid gap-2 rounded-2xl border border-[#730790]/10 bg-white/80 p-3 text-[11px] text-[#5f5668]">
                          {shipmentExistingDocuments.map((doc, index) => (
                            <div
                              key={`${doc.path}-${index}`}
                              className="flex flex-wrap items-center justify-between gap-2"
                            >
                              <span>{doc.name}</span>
                              <button
                                type="button"
                                onClick={() => handleShipmentDocumentDownload(doc)}
                                className="rounded-full border border-[#730790]/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                              >
                                Download
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {shipmentDocuments.length > 0 ? (
                        <div className="grid gap-3">
                          {shipmentDocuments.map((doc, index) => (
                            <div
                              key={`doc-${index}`}
                              className="grid gap-2 rounded-2xl border border-[#730790]/10 bg-white/80 p-3"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                                  Documento {index + 1}
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setShipmentDocuments((prev) =>
                                      prev.filter((_, idx) => idx !== index)
                                    )
                                  }
                                  className="rounded-full border border-red-200 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-red-600"
                                >
                                  Remover
                                </button>
                              </div>
                              <input
                                value={doc.name}
                                onChange={(event) =>
                                  setShipmentDocuments((prev) =>
                                    prev.map((item, idx) =>
                                      idx === index
                                        ? { ...item, name: event.target.value }
                                        : item
                                    )
                                  )
                                }
                                placeholder="Nome do documento"
                                className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                                required
                              />
                              <input
                                type="file"
                                onChange={(event) => {
                                  const file = event.target.files?.[0] ?? null;
                                  setShipmentDocuments((prev) =>
                                    prev.map((item, idx) =>
                                      idx === index ? { ...item, file } : item
                                    )
                                  );
                                }}
                                className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                                required
                              />
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {shipmentDocumentError ? (
                        <p className="text-[11px] font-semibold text-red-600">
                          {shipmentDocumentError}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="rounded-full bg-[#730790] px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-white disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {isSubmitting
                        ? "Salvando..."
                        : editingShipmentId
                        ? "Atualizar envio"
                        : "Salvar envio"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowShipmentForm(false)}
                      className="rounded-full border border-[#730790]/25 px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#730790]"
                    >
                      Cancelar
                    </button>
                      </div>
                      </form>
                    </div>
                  </div>
                </div>
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Dashboard
                </p>
                <button
                  type="button"
                  onClick={() => toggleDashboard("admin_envios")}
                  className="inline-flex items-center gap-2 rounded-full border border-[#730790]/25 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                >
                  {isDashboardCollapsed("admin_envios") ? "Mostrar" : "Recolher"}
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`h-4 w-4 transition ${
                      isDashboardCollapsed("admin_envios") ? "" : "rotate-180"
                    }`}
                    aria-hidden="true"
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
              </div>
              {!isDashboardCollapsed("admin_envios") ? (
                <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  {[
                    { label: "Envios totais", value: metrics.shipmentsTotal },
                    ...shipmentStatusCards,
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-lg shadow-[#2f173f]/10"
                    >
                      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                        {item.label}
                      </p>
                      <p className="mt-3 text-2xl font-semibold text-[#1d1824]">
                        {loading ? "..." : item.value}
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="flex flex-wrap items-end gap-3 text-xs text-[#5f5668]">
                <label className="flex flex-1 flex-col gap-2">
                  Pesquisar envios
                  <input
                    type="search"
                    value={shipmentSearch}
                    onChange={(event) => setShipmentSearch(event.target.value)}
                    placeholder="Codigo, cliente, vendedor, descricao..."
                    className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                  />
                </label>
                <label className="flex flex-col gap-2">
                  Status
                  <select
                    value={shipmentStatusFilter}
                    onChange={(event) => setShipmentStatusFilter(event.target.value)}
                    className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                  >
                    {shipmentStatusOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
                {isAdmin ? (
                  <label className="flex flex-col gap-2">
                    Vendedor
                    <select
                      value={shipmentSellerFilter}
                      onChange={(event) => setShipmentSellerFilter(event.target.value)}
                      className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                    >
                      {sellerFilterOptions.map((option) => (
                        <option key={option} value={option}>
                          {option === "Todos" ? "Todos" : resolveSellerLabel(option)}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setShipmentStatusFilter("Todos");
                    setShipmentSellerFilter("Todos");
                    setShipmentSearch("");
                  }}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#730790]/25 bg-white/80 text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
                  aria-label="Limpar filtros"
                  title="Limpar filtros"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
                    <path
                      d="M6 6l12 12M18 6L6 18"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      shipmentsListRef.current?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      });
                    } catch {
                      // ignore
                    }
                  }}
                  className="hidden rounded-full border border-[#730790]/25 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790] md:inline-flex"
                >
                  Ver todos os envios
                </button>
                <button
                  type="button"
                  onClick={() => setShowStatusManager(true)}
                  className="hidden rounded-full bg-[#730790] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-white md:inline-flex"
                >
                  Gerenciar status
                </button>
              </div>
              {showStatusManager && (
                <div
                  className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 sm:items-center"
                  onClick={() => setShowStatusManager(false)}
                >
                  <div
                    className="w-full max-w-3xl max-h-[92svh] overflow-hidden rounded-3xl border border-white/70 bg-white/95 shadow-2xl shadow-black/20"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <div className="flex max-h-[92svh] flex-col">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#730790]/10 px-4 py-5 sm:px-6">
                      <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                        Gerenciar status
                      </h2>
                      <button
                        type="button"
                        onClick={() => setShowStatusManager(false)}
                        className="rounded-full border border-[#730790]/25 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                      >
                        Fechar
                      </button>
                    </div>
                      <div className="flex-1 overflow-y-auto px-4 py-6 text-xs text-[#5f5668] sm:px-6">
                        <p className="text-xs text-[#5f5668]">
                          Personalize os status dos envios.
                        </p>
                        <div className="mt-4 flex flex-col gap-3">
                      {shipmentStatusItems.length === 0 ? (
                        <p className="text-xs text-[#6b6275]">
                          Nenhum status cadastrado. Crie os status que deseja usar nos envios.
                        </p>
                      ) : null}
                      <div className="flex flex-wrap gap-2">
                        {shipmentStatusItems.map((status) => (
                          <span
                            key={status.id}
                            className="inline-flex items-center gap-2 rounded-full border border-[#730790]/20 bg-white/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                          >
                            {editingShipmentStatusId === status.id ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  value={editingShipmentStatusName}
                                  onChange={(event) =>
                                    setEditingShipmentStatusName(event.target.value)
                                  }
                                  className="w-40 rounded-full border border-[#730790]/30 bg-white px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#2b2334]"
                                />
                                <label className="inline-flex items-center gap-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                              <input
                                type="checkbox"
                                checked={editingShipmentStatusInitial}
                                onChange={(event) => {
                                  const checked = event.target.checked;
                                  setEditingShipmentStatusInitial(checked);
                                  if (checked) {
                                    setEditingShipmentStatusFinal(false);
                                  }
                                }}
                                className="h-3 w-3 accent-[#730790]"
                              />
                                  Inicial
                                </label>
                                <label className="inline-flex items-center gap-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                              <input
                                type="checkbox"
                                checked={editingShipmentStatusFinal}
                                onChange={(event) => {
                                  const checked = event.target.checked;
                                  setEditingShipmentStatusFinal(checked);
                                  if (checked) {
                                    setEditingShipmentStatusInitial(false);
                                  }
                                }}
                                className="h-3 w-3 accent-[#730790]"
                              />
                                  Final
                                </label>
                                <label className="inline-flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                                  Cor
                                  <input
                                    type="color"
                                    value={editingShipmentStatusColor}
                                    onChange={(event) =>
                                      setEditingShipmentStatusColor(event.target.value)
                                    }
                                    className="h-6 w-8 rounded-md border border-[#730790]/20 bg-transparent"
                                  />
                                </label>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className="inline-flex h-2.5 w-2.5 rounded-full"
                                  style={{ backgroundColor: status.color ?? "#730790" }}
                                />
                                <span>{status.name}</span>
                                {status.isInitial ? (
                                  <span className="rounded-full bg-[#730790]/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                                    Inicial
                                  </span>
                                ) : null}
                                {status.isFinal ? (
                                  <span className="rounded-full bg-[#2ecc71]/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#1f8a51]">
                                    Final
                                  </span>
                                ) : null}
                              </div>
                            )}
                            {editingShipmentStatusId === status.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={handleUpdateShipmentStatus}
                                  className="rounded-full border border-[#730790]/30 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                                >
                                  Salvar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingShipmentStatusId(null);
                                    setEditingShipmentStatusName("");
                                    setEditingShipmentStatusInitial(false);
                                    setEditingShipmentStatusFinal(false);
                                    setEditingShipmentStatusColor("#730790");
                                  }}
                                  className="rounded-full border border-[#d9d2e3] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]"
                                >
                                  Cancelar
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingShipmentStatusId(status.id);
                                    setEditingShipmentStatusName(status.name);
                                    setEditingShipmentStatusInitial(Boolean(status.isInitial));
                                    setEditingShipmentStatusFinal(Boolean(status.isFinal));
                                    setEditingShipmentStatusColor(status.color ?? "#730790");
                                  }}
                                  className="ml-1 inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#730790]/30 text-[#730790] transition hover:bg-[#730790]/10"
                                  aria-label="Editar status"
                                >
                                  <PencilIcon className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteShipmentStatus(status.id)}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-red-200 text-red-600 transition hover:bg-red-50"
                                  aria-label="Excluir status"
                                >
                                  <TrashIcon className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-[#5f5668]">
                      <label className="flex flex-1 flex-col gap-2">
                        Novo status
                        <input
                          type="text"
                          value={newShipmentStatus}
                          onChange={(event) => setNewShipmentStatus(event.target.value)}
                          placeholder="Ex: Em rota de entrega"
                          className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                        />
                      </label>
                      <label className="inline-flex items-center gap-2 rounded-full border border-[#730790]/20 bg-white/80 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                        <input
                          type="checkbox"
                          checked={newShipmentStatusInitial}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setNewShipmentStatusInitial(checked);
                            if (checked) {
                              setNewShipmentStatusFinal(false);
                            }
                          }}
                          className="h-3.5 w-3.5 accent-[#730790]"
                        />
                        Status inicial
                      </label>
                      <label className="inline-flex items-center gap-2 rounded-full border border-[#2ecc71]/20 bg-white/80 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                        <input
                          type="checkbox"
                          checked={newShipmentStatusFinal}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setNewShipmentStatusFinal(checked);
                            if (checked) {
                              setNewShipmentStatusInitial(false);
                            }
                          }}
                          className="h-3.5 w-3.5 accent-[#2ecc71]"
                        />
                        Status final
                      </label>
                      <label className="inline-flex items-center gap-2 rounded-full border border-[#730790]/20 bg-white/80 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                        Cor
                        <input
                          type="color"
                          value={newShipmentStatusColor}
                          onChange={(event) => setNewShipmentStatusColor(event.target.value)}
                          className="h-6 w-8 rounded-md border border-[#730790]/20 bg-transparent"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={handleAddShipmentStatus}
                        disabled={isSubmitting}
                        className="rounded-full bg-[#730790] px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.25em] text-white disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        Adicionar
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
              )}
              <div
                ref={shipmentsListRef}
                className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10"
              >
  <div className="flex items-center justify-between">
    <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
      Envios em aberto
    </h2>
    <span className="text-xs text-[#6b6275]">
      {loading ? "..." : `${filteredShipments.length} envios`}
    </span>
  </div>
  <div className="mt-4 grid gap-4 lg:grid-cols-2">
    {filteredShipments.map((shipment) => {
      const issueReports = normalizeShipmentIssueReports(shipment as unknown as Record<string, unknown>);
      const unresolvedIssues = issueReports.filter((item) => !item.resolved);
      const unresolvedCount = unresolvedIssues.length;
      const hasPendingIssue = unresolvedCount > 0;
      const latestIssue = unresolvedIssues[0] ?? issueReports[0];
      const issuePhotosCount = issueReports.reduce(
        (total, report) => total + (report.photos?.length ?? 0),
        0
      );

      return (
        <div
          key={shipment.id}
          className="rounded-2xl border-2 bg-white/80 p-4 text-sm text-[#4f475b]"
          style={{
            borderColor: hasPendingIssue
              ? "rgba(214,48,49,0.7)"
              : shipmentStatusColorMap[normalizeStatusName(shipment.status)] ??
                "rgba(115,7,144,0.15)",
            boxShadow: hasPendingIssue ? "0 0 0 2px rgba(214,48,49,0.15)" : undefined,
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                Codigo
              </p>
              <p className="text-lg font-semibold text-[#2b2334]">
                {shipment.code}
              </p>
              <p className="mt-1 text-xs text-[#6b6275]">
                Cliente: {shipment.clientId ? clientLookup.get(shipment.clientId) ?? shipment.clientId : "-"}
              </p>
              <p className="mt-1 text-xs text-[#6b6275]">
                Entrega estimada: {shipment.eta ?? "-"}
              </p>
              {isAdmin ? (
                <p className="mt-1 text-xs text-[#6b6275]">
                  Vendedor: {resolveSellerLabel(shipment.sellerId)}
                </p>
              ) : null}
              {latestIssue ? (
                <p className={`mt-2 text-xs font-semibold ${hasPendingIssue ? "text-[#d63031]" : "text-[#217a46]"}`}>
                  {hasPendingIssue ? "Última reportação pendente" : "Última reportação"}: {latestIssue.description}
                </p>
              ) : null}
            </div>
            <span
              className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] ${
                statusPill[shipment.status ?? ""] ?? "bg-[#730790]/10 text-[#730790]"
              }`}
            >
              {shipment.status ?? "-"}
            </span>
          </div>
          {hasPendingIssue ? (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#d63031]/30 bg-[#d63031]/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#d63031]">
              Atenção: {unresolvedCount} reportação(ões) pendente(s)
            </div>
          ) : issueReports.length ? (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#2ecc71]/30 bg-[#2ecc71]/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#217a46]">
              Reportações resolvidas
            </div>
          ) : null}
          <div className="mt-3 grid gap-3 text-xs">
            <div className="flex flex-wrap gap-2">
              <span className="rounded-full border border-[#730790]/20 bg-white/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                Fotos: {(shipment.photos?.length ?? 0) + issuePhotosCount}
              </span>
              <span className="rounded-full border border-[#730790]/20 bg-white/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                Docs: {shipment.documents?.length ?? 0}
              </span>
            </div>
            <label className="flex flex-col gap-2">
              Alterar status
              <select
                value={shipment.status ?? ""}
                onChange={(event) => handleQuickStatusUpdate(shipment.id, event.target.value)}
                className="rounded-2xl border border-[#730790]/20 bg-white/90 px-3 py-2 text-sm text-[#2b2334]"
                disabled={!availableShipmentStatuses.length}
              >
                {!availableShipmentStatuses.length ? (
                  <option value="">Cadastre um status primeiro</option>
                ) : null}
                {availableShipmentStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
            {shipment.documents && shipment.documents.length > 0 ? (
              <div className="rounded-2xl border border-[#730790]/10 bg-white/80 p-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                  Documentos
                </p>
                <div className="mt-2 flex flex-col gap-2">
                  {shipment.documents.map((doc, idx) => (
                    <button
                      key={`${doc.path}-${idx}`}
                      type="button"
                      onClick={() => handleShipmentDocumentDownload(doc)}
                      className="flex items-center justify-between rounded-full border border-[#730790]/20 px-3 py-1 text-[11px] font-semibold text-[#730790]"
                    >
                      <span>{doc.name}</span>
                      <span>Download</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShipmentDetailsId(shipment.id)}
              className="inline-flex items-center gap-2 rounded-full border border-[#730790]/25 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
            >
              Detalhes
            </button>
            <button
              type="button"
              onClick={() => startEditShipment(shipment)}
              className="inline-flex items-center gap-2 rounded-full border border-[#730790]/25 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
            >
              <PencilIcon className="h-3 w-3" />
              Editar
            </button>
            <button
              type="button"
              onClick={() => handleDeleteShipment(shipment.id)}
              className="inline-flex items-center gap-2 rounded-full border border-red-200 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-red-600"
            >
              <TrashIcon className="h-3 w-3" />
              Excluir
            </button>
          </div>
        </div>
      );
    })}
    {!loading && filteredShipments.length === 0 ? (
      <p className="text-xs text-[#6b6275]">Nenhum envio em aberto.</p>
    ) : null}
  </div>
</div>

            </>
          )}

          {activeTab === "Clientes" && (
            <>
              {renderHeader(
                "Clientes",
                "Gerencie acesso, dados e status dos Clientes Megabox."
              )}
              {renderFeedback()}
              {showClientForm ? (
                <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 sm:items-center">
                  <div className="w-full max-w-4xl max-h-[92svh] overflow-hidden rounded-3xl border border-white/70 bg-white/95 shadow-2xl shadow-black/20">
                    <div className="flex max-h-[92svh] flex-col">
                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#730790]/10 px-4 py-5 sm:px-6">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                            {editingClientId ? "Editar Cliente" : "Registrar manualmente"}
                          </p>
                          <p className="mt-2 text-sm text-[#5f5668]">
                            Cadastre dados do cliente e gere um link seguro para definir senha.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setShowClientForm(false);
                            setEditingClientId(null);
                            setClientPasswordLink(null);
                          }}
                          className="rounded-full border border-[#730790]/25 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
                        >
                          Fechar
                        </button>
                      </div>

                      <form
                        onSubmit={handleSaveClient}
                        className="flex-1 overflow-y-auto px-4 py-6 text-xs text-[#5f5668] sm:px-6"
                      >
                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="flex flex-col gap-2">
                      Responsavel
                      <input
                        value={clientForm.responsavel}
                        onChange={(event) =>
                          setClientForm((prev) => ({
                            ...prev,
                            responsavel: event.target.value,
                          }))
                        }
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                        required
                      />
                    </label>
                    <label className="flex flex-col gap-2">
                      E-mail
                      <input
                        type="email"
                        value={clientForm.email}
                        onChange={(event) =>
                          setClientForm((prev) => ({
                            ...prev,
                            email: event.target.value,
                          }))
                        }
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                        required
                      />
                    </label>
                    <label className="flex flex-col gap-2">
                      Razao social
                      <input
                        value={clientForm.razaoSocial}
                        onChange={(event) =>
                          setClientForm((prev) => ({
                            ...prev,
                            razaoSocial: event.target.value,
                          }))
                        }
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                        required
                      />
                    </label>
                    <label className="flex flex-col gap-2">
                      CNPJ
                      <input
                        value={clientForm.cnpj}
                        onChange={(event) =>
                          setClientForm((prev) => ({
                            ...prev,
                            cnpj: maskCnpj(event.target.value),
                          }))
                        }
                        inputMode="numeric"
                        placeholder="00.000.000/0000-00"
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                        required
                      />
                    </label>
                    <label className="flex flex-col gap-2">
                      Endereco
                      <input
                        value={clientForm.endereco}
                        onChange={(event) =>
                          setClientForm((prev) => ({
                            ...prev,
                            endereco: event.target.value,
                          }))
                        }
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                        required
                      />
                    </label>
                    <label className="flex flex-col gap-2">
                      Telefone
                      <input
                        value={clientForm.telefone}
                        onChange={(event) =>
                          setClientForm((prev) => ({
                            ...prev,
                            telefone: maskPhone(event.target.value),
                          }))
                        }
                        inputMode="numeric"
                        placeholder="(00) 00000-0000"
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                        required
                      />
                    </label>
                    <label className="flex flex-col gap-2">
                      Status
                      <select
                        value={clientForm.status}
                        onChange={(event) =>
                          setClientForm((prev) => ({
                            ...prev,
                            status: event.target.value,
                          }))
                        }
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                      >
                        <option value="Ativo">Ativo</option>
                        <option value="Inativo">Inativo</option>
                      </select>
                    </label>
                    <label className="flex flex-col gap-2 md:col-span-2">
                      Observações
                      <textarea
                        value={clientForm.notes}
                        onChange={(event) =>
                          setClientForm((prev) => ({
                            ...prev,
                            notes: event.target.value,
                          }))
                        }
                        className="min-h-[100px] rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                      />
                    </label>
                    {!editingClientId ? (
                      <label className="flex flex-col gap-2 md:col-span-2">
                        Link de definicao de senha
                        <input
                          type="text"
                          value={clientPasswordLink ?? ""}
                          readOnly
                          placeholder="Link sera exibido aqui"
                          className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                        />
                      </label>
                    ) : null}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="rounded-full bg-[#730790] px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-white disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {isSubmitting
                        ? "Salvando..."
                        : editingClientId
                        ? "Salvar Cliente"
                        : "Gerar link"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowClientForm(false);
                        setEditingClientId(null);
                        setClientPasswordLink(null);
                      }}
                      className="rounded-full border border-[#730790]/25 px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#730790]"
                    >
                      Cancelar
                    </button>
                  </div>
                      </form>
                    </div>
                  </div>
                </div>
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Dashboard
                </p>
                <button
                  type="button"
                  onClick={() => toggleDashboard("admin_clientes")}
                  className="inline-flex items-center gap-2 rounded-full border border-[#730790]/25 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                >
                  {isDashboardCollapsed("admin_clientes") ? "Mostrar" : "Recolher"}
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`h-4 w-4 transition ${
                      isDashboardCollapsed("admin_clientes") ? "" : "rotate-180"
                    }`}
                    aria-hidden="true"
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
              </div>
              {!isDashboardCollapsed("admin_clientes") ? (
                <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  {[
                    { label: "Clientes ativos", value: metrics.activeClients },
                    { label: "Total de Clientes", value: metrics.clientsTotal },
                    { label: "Convites pendentes", value: "-" },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-lg shadow-[#2f173f]/10"
                    >
                      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                        {item.label}
                      </p>
                      <p className="mt-3 text-2xl font-semibold text-[#1d1824]">
                        {loading ? "..." : item.value}
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="grid gap-6">
                <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
                  <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                    Convites e acessos
                  </h2>
                  <div className="mt-4 grid gap-4 text-sm text-[#4f475b]">
                    <form
                      onSubmit={handleInvite}
                      className="rounded-2xl border border-[#730790]/10 bg-white/80 p-4"
                    >
                      <p className="font-semibold text-[#2b2334]">Convite rapido</p>
                      <p className="mt-2 text-xs text-[#5f5668]">
                        Envie um link temporario para cadastro do Cliente.
                      </p>
                      <label className="mt-3 flex flex-col gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                        Expira em (horas)
                        <input
                          type="number"
                          min={1}
                          max={168}
                          value={inviteExpiresInHours}
                          onChange={(event) =>
                            setInviteExpiresInHours(Number(event.target.value || 48))
                          }
                          className="w-full rounded-xl border border-[#730790]/20 bg-white/90 px-3 py-2 text-sm text-[#2b2334] focus:outline-none"
                        />
                      </label>
                      <input
                        type="text"
                        value={inviteLink ?? ""}
                        readOnly
                        placeholder="Link sera exibido aqui"
                        className="mt-3 w-full rounded-xl border border-[#730790]/20 bg-white/90 px-3 py-2 text-xs text-[#2b2334] focus:outline-none"
                      />
                      {inviteLinks.length > 1 ? (
                        <div className="mt-2 space-y-1">
                          {inviteLinks
                            .filter((link) => link !== inviteLink)
                            .map((link) => (
                              <p key={link} className="text-[11px] text-[#5f5668] break-all">
                                {link}
                              </p>
                            ))}
                        </div>
                      ) : null}
                      {inviteError ? (
                        <p className="mt-2 text-[11px] font-semibold text-red-600">
                          {inviteError}
                        </p>
                      ) : null}
                      <div className="mt-3 flex justify-center">
                        <button
                          type="submit"
                          disabled={inviteLoading}
                          className="inline-flex items-center justify-center rounded-full bg-[#730790] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.3em] text-white disabled:cursor-not-allowed disabled:opacity-70"
                        >
                          {inviteLoading ? "Gerando..." : "Gerar link"}
                        </button>
                      </div>
                    </form>
                    <div className="rounded-2xl border border-[#730790]/10 bg-white/80 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-semibold text-[#2b2334]">Links gerados</p>
                        <span className="text-xs text-[#6b6275]">
                          {loading ? "..." : `${inviteItems.length} links`}
                        </span>
                      </div>
                      <p className="mt-2 text-[11px] text-[#6b6275]">
                        Links expirados ou com cadastro concluido sao removidos automaticamente em ate 24 horas.
                      </p>
                      <div className="mt-3 space-y-2">
                        {inviteItems.map((invite) => {
                          const status = invite.status ?? "active";
                          const isExpired =
                            invite.expiresAt &&
                            new Date(invite.expiresAt).getTime() < Date.now();
                          const stage =
                            status === "used"
                              ? "Cadastro concluido"
                              : status === "expired" || isExpired
                              ? "Expirado"
                              : invite.openedAt
                              ? "Aberto"
                              : "Não aberto";
                          const stageStyle =
                            stage === "Cadastro concluido"
                              ? "bg-[#2ecc71]/15 text-[#217a46]"
                              : stage === "Expirado"
                              ? "bg-[#f6b93b]/15 text-[#a46b00]"
                              : stage === "Aberto"
                              ? "bg-[#730790]/10 text-[#730790]"
                              : "bg-[#1d1824]/5 text-[#5f5668]";
                          const links = ensureInviteLinks(invite.links, invite.token);
                          return (
                            <div
                              key={invite.id}
                              className="rounded-2xl border border-[#730790]/10 bg-white/90 px-4 py-3 text-xs text-[#4f475b]"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="space-y-1">
                                  <p className="font-semibold text-[#2b2334]">
                                    {invite.token
                                      ? `Token: ${invite.token.slice(0, 10)}...`
                                      : `Invite ${invite.id}`}
                                  </p>
                                  <p className="text-[11px] text-[#6b6275]">
                                    Criado: {formatDate(invite.createdAt)} | Expira: {formatDate(invite.expiresAt)}
                                  </p>
                                  <p className="text-[11px] text-[#6b6275]">
                                    Aberto: {formatDate(invite.openedAt ?? undefined)} | Cadastro: {formatDate(invite.usedAt)}
                                  </p>
                                </div>
                                <span
                                  className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] ${stageStyle}`}
                                >
                                  {stage}
                                </span>
                              </div>
                              <div className="mt-3 flex flex-wrap justify-end gap-2">
                                {links.map((link) => (
                                  <button
                                    key={`${invite.id}-${link}`}
                                    type="button"
                                    onClick={() => window.open(link, "_blank", "noopener")}
                                    className="rounded-full border border-[#730790]/25 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                                  >
                                    {links.length > 1
                                      ? `Abrir ${inviteHostLabel(link)}`
                                      : "Abrir link"}
                                  </button>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => handleDeleteInvite(invite.id)}
                                  className="rounded-full border border-red-200 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-red-600"
                                >
                                  Excluir
                                </button>
                              </div>
                            </div>
                          );
                        })}
                        {!loading && inviteItems.length === 0 ? (
                          <p className="text-xs text-[#6b6275]">Nenhum link gerado.</p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {isAdmin && activeTab === "Produtos e Serviços" && (
            <>
              {renderHeader(
                "Produtos e Serviços",
                "Gerencie produtos e serviços cadastrados com filtros e busca."
              )}
              {renderFeedback()}
              {showCatalogForm ? (
                <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 sm:items-center">
                  <div className="w-full max-w-4xl max-h-[92svh] overflow-hidden rounded-3xl border border-white/70 bg-white/95 shadow-2xl shadow-black/20">
                    <div className="flex max-h-[92svh] flex-col">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#730790]/10 px-4 py-5 sm:px-6">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                          {editingCatalogId ? "Editar item" : "Criar novo item"}
                        </p>
                        <p className="mt-2 text-sm text-[#5f5668]">
                          Cadastre produto ou serviço com fotos e detalhes.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowCatalogForm(false);
                          setCatalogImageFiles([]);
                          setCatalogExistingImages([]);
                          setCatalogImageError(null);
                        }}
                        className="rounded-full border border-[#730790]/25 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
                      >
                        Fechar
                      </button>
                    </div>
                    <form
                      onSubmit={handleCreateCatalogItem}
                      className="flex-1 overflow-y-auto px-4 py-6 text-xs text-[#5f5668] sm:px-6"
                    >
                      <div className="grid gap-4 md:grid-cols-2">
                        <label className="flex flex-col gap-2">
                          Nome
                          <input
                            value={catalogForm.name}
                            onChange={(event) =>
                              setCatalogForm((prev) => ({
                                ...prev,
                                name: event.target.value,
                              }))
                            }
                            className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                            required
                          />
                        </label>
                        <label className="flex flex-col gap-2">
                          Tipo
                          <select
                            value={catalogForm.type}
                            onChange={(event) =>
                              setCatalogForm((prev) => ({
                                ...prev,
                                type: event.target.value,
                              }))
                            }
                            className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                          >
                            <option value="produto">Produto</option>
                              <option value="servico">Serviço</option>
                          </select>
                        </label>
                        <label className="flex flex-col gap-2">
                          Status
                          <select
                            value={catalogForm.status}
                            onChange={(event) =>
                              setCatalogForm((prev) => ({
                                ...prev,
                                status: event.target.value,
                              }))
                            }
                            className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                          >
                            <option value="Ativo">Ativo</option>
                            <option value="Inativo">Inativo</option>
                          </select>
                        </label>
                        <label className="flex flex-col gap-2">
                          Categoria
                          <select
                            value={catalogForm.category}
                            onChange={(event) =>
                              setCatalogForm((prev) => ({
                                ...prev,
                                category: event.target.value,
                              }))
                            }
                            className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                          >
                            <option value="">
                              {catalogCategoryNames.length
                                ? "Selecione uma categoria"
                                : "Cadastre uma categoria primeiro"}
                            </option>
                            {catalogCategoryNames.map((name) => (
                              <option key={name} value={name}>
                                {name}
                              </option>
                            ))}
                            {catalogForm.category &&
                            !catalogCategoryNames.includes(catalogForm.category) ? (
                              <option value={catalogForm.category}>
                                {catalogForm.category} (atual)
                              </option>
                            ) : null}
                          </select>
                        </label>
                        <label className="flex flex-col gap-2">
                          Preco
                          <input
                            type="number"
                            value={catalogForm.price}
                            onChange={(event) =>
                              setCatalogForm((prev) => ({
                                ...prev,
                                price: event.target.value,
                              }))
                            }
                            disabled={catalogHasNoPrice}
                            className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                          />
                        </label>
                        <label className="flex items-center gap-2 text-xs text-[#5f5668]">
                          <input
                            type="checkbox"
                            checked={catalogHasNoPrice}
                            onChange={(event) => {
                              setCatalogHasNoPrice(event.target.checked);
                              if (event.target.checked) {
                                setCatalogForm((prev) => ({ ...prev, price: "" }));
                              }
                            }}
                            className="h-4 w-4 accent-[#730790]"
                          />
                          Não aplicar preço
                        </label>
                        <label className="flex flex-col gap-2 md:col-span-2">
                          Tipos de material (separados por virgula)
                          <input
                            value={catalogForm.materials}
                            onChange={(event) =>
                              setCatalogForm((prev) => ({
                                ...prev,
                                materials: event.target.value,
                              }))
                            }
                            placeholder="Ex: Madeira, Plastico, Aco"
                            className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                          />
                        </label>
                        <div className="flex flex-col gap-3 md:col-span-2">
                          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                            Fotos do item (maximo 3)
                          </span>

                          {catalogExistingImages.length > 0 ||
                          catalogImageFiles.length > 0 ? (
                            <div className="grid gap-3 sm:grid-cols-3">
                              {catalogExistingImages.map((path) => {
                                const src = path.startsWith("http")
                                  ? path
                                  : catalogImageUrls[path];
                                return (
                                  <div
                                    key={path}
                                    className="group relative h-28 overflow-hidden rounded-2xl border border-[#730790]/15 bg-[#f4f0f8]"
                                  >
                                    {src ? (
                                      <Image
                                        src={src}
                                        alt="Foto existente"
                                        fill
                                        className="object-cover"
                                      />
                                    ) : (
                                      <div className="h-full w-full animate-pulse bg-[#730790]/10" />
                                    )}
                                    <span className="absolute left-2 top-2 rounded-full bg-white/80 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                                      Existente
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setCatalogExistingImages((prev) =>
                                          prev.filter((item) => item !== path)
                                        )
                                      }
                                      className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100"
                                      aria-label="Remover foto existente"
                                    >
                                      <svg
                                        viewBox="0 0 24 24"
                                        className="h-4 w-4"
                                        fill="none"
                                      >
                                        <path
                                          d="M6 6l12 12M18 6L6 18"
                                          stroke="currentColor"
                                          strokeWidth="1.8"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      </svg>
                                    </button>
                                  </div>
                                );
                              })}
                              {catalogImageFiles.map((file, index) => {
                                const preview = catalogImagePreviews[index];
                                return (
                                  <div
                                    key={`${file.name}-${index}`}
                                    className="group relative h-28 overflow-hidden rounded-2xl border border-[#730790]/15 bg-[#f4f0f8]"
                                  >
                                    {preview ? (
                                      <Image
                                        src={preview}
                                        alt={file.name}
                                        fill
                                        className="object-cover"
                                      />
                                    ) : (
                                      <div className="h-full w-full animate-pulse bg-[#730790]/10" />
                                    )}
                                    <span className="absolute left-2 top-2 rounded-full bg-white/80 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                                      Nova
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setCatalogImageFiles((prev) =>
                                          prev.filter((_, idx) => idx !== index)
                                        )
                                      }
                                      className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100"
                                      aria-label="Remover foto selecionada"
                                    >
                                      <svg
                                        viewBox="0 0 24 24"
                                        className="h-4 w-4"
                                        fill="none"
                                      >
                                        <path
                                          d="M6 6l12 12M18 6L6 18"
                                          stroke="currentColor"
                                          strokeWidth="1.8"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                        />
                                      </svg>
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          ) : null}

                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            disabled={
                              catalogExistingImages.length + catalogImageFiles.length >= 3
                            }
                            onChange={(event) => {
                              const files = Array.from(event.target.files ?? []);
                              const maxNew = Math.max(0, 3 - catalogExistingImages.length);
                              const limited = files.slice(0, maxNew);
                              if (files.length > maxNew) {
                                setCatalogImageError("Limite de 3 fotos atingido.");
                              } else {
                                setCatalogImageError(null);
                              }
                              setCatalogImageFiles(limited);
                            }}
                            className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334] file:mr-3 file:rounded-full file:border-0 file:bg-[#730790]/10 file:px-4 file:py-2 file:text-xs file:font-semibold file:uppercase file:tracking-[0.2em] file:text-[#730790] disabled:cursor-not-allowed disabled:opacity-60"
                          />

                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#5f5668]">
                            <span>
                              Total:{" "}
                              {catalogExistingImages.length + catalogImageFiles.length}/3
                            </span>
                            {catalogExistingImages.length > 0 ? (
                              <span>Existentes: {catalogExistingImages.length}</span>
                            ) : null}
                            {catalogImageFiles.length > 0 ? (
                              <span>Novas: {catalogImageFiles.length}</span>
                            ) : null}
                            {catalogImageFiles.length > 0 ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setCatalogImageFiles([]);
                                  setCatalogImageError(null);
                                }}
                                className="rounded-full border border-[#730790]/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                              >
                                Limpar novas
                              </button>
                            ) : null}
                          </div>
                          {catalogImageError ? (
                            <p className="text-[11px] font-semibold text-red-600">
                              {catalogImageError}
                            </p>
                          ) : null}
                        </div>
                        <label className="flex flex-col gap-2 md:col-span-2">
                          Descricao
                          <textarea
                            value={catalogForm.description}
                            onChange={(event) =>
                              setCatalogForm((prev) => ({
                                ...prev,
                                description: event.target.value,
                              }))
                            }
                            className="min-h-[120px] rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                          />
                        </label>
                      </div>
                      <div className="mt-6 flex flex-wrap justify-end gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setShowCatalogForm(false);
                            setCatalogImageFiles([]);
                            setCatalogExistingImages([]);
                            setCatalogImageError(null);
                          }}
                          className="rounded-full border border-[#730790]/25 px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#730790]"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="rounded-full bg-[#730790] px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.25em] text-white disabled:cursor-not-allowed disabled:opacity-70"
                        >
                          {isSubmitting
                            ? "Salvando..."
                            : editingCatalogId
                            ? "Atualizar item"
                            : "Salvar item"}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
                </div>
              ) : null}
              <div className="flex flex-wrap items-end gap-3 text-xs text-[#5f5668]">
                <label className="flex flex-1 flex-col gap-2">
                  Buscar
                  <input
                    value={catalogSearch}
                    onChange={(event) => setCatalogSearch(event.target.value)}
                    placeholder="Nome, descricao, categoria..."
                    className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                  />
                </label>
                <label className="flex flex-col gap-2">
                  Tipo
                  <select
                    value={catalogTypeFilter}
                    onChange={(event) => setCatalogTypeFilter(event.target.value)}
                    className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                  >
                    {catalogTypeOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-2">
                  Categoria
                  <select
                    value={catalogCategoryFilter}
                    onChange={(event) => setCatalogCategoryFilter(event.target.value)}
                    className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                  >
                    {catalogCategoryOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-2">
                  Status
                  <select
                    value={catalogStatusFilter}
                    onChange={(event) => setCatalogStatusFilter(event.target.value)}
                    className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                  >
                    {catalogStatusOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setCatalogSearch("");
                    setCatalogStatusFilter("Todos");
                    setCatalogTypeFilter("Todos");
                    setCatalogCategoryFilter("Todos");
                  }}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#730790]/25 bg-white/80 text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
                  aria-label="Limpar filtros"
                  title="Limpar filtros"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
                    <path
                      d="M6 6l12 12M18 6L6 18"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>
              <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {catalogDetailItems.map((item) => {
                  const imagePath = item.images?.[0];
                  const imageUrl = imagePath
                    ? imagePath.startsWith("http")
                      ? imagePath
                      : catalogImageUrls[imagePath]
                    : "";
                  return (
                    <div
                      key={item.id}
                      className="flex h-full flex-col overflow-hidden rounded-3xl border border-[#730790]/10 bg-white/90 shadow-lg shadow-[#2f173f]/10"
                    >
                      <div className="relative h-40 w-full bg-[#f4f0f8]">
                        <Image
                          src={imageUrl || "/imagens_megabox/paletes-madeira.png"}
                          alt={item.name}
                          fill
                          className="object-cover"
                        />
                        <span
                          className={`absolute right-3 top-3 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] ${
                            item.status === "Inativo"
                              ? "bg-[#f6b93b]/15 text-[#a46b00]"
                              : "bg-[#730790]/10 text-[#730790]"
                          }`}
                        >
                          {item.status ?? "Ativo"}
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col gap-3 p-4 text-sm text-[#4f475b]">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                            {item.type ?? "Item"}
                          </p>
                          <p className="text-lg font-semibold text-[#2b2334]">
                            {item.name}
                          </p>
                        </div>
                        <p className="text-xs text-[#6b6275]">
                          {item.category ? `Categoria: ${item.category}` : "Sem categoria"}
                        </p>
                        <p className="text-xs text-[#6b6275]">
                          {item.materials?.length
                            ? `Materiais: ${item.materials.join(", ")}`
                            : "Materiais: -"}
                        </p>
                        <p className="text-sm font-semibold text-[#2b2334]">
                          {formatCurrency(item.price)}
                        </p>
                        <p className="text-xs text-[#6b6275] line-clamp-3">
                          {item.description || "Sem descricao."}
                        </p>
                        <div className="mt-auto flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => startEditCatalogItem(item)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#730790]/25 text-[#730790] transition hover:bg-[#730790]/10"
                            aria-label="Editar item"
                          >
                            <PencilIcon className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCatalogItem(item.id)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-red-200 text-red-600 transition hover:bg-red-50"
                            aria-label="Excluir item"
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {!loading && catalogDetailItems.length === 0 ? (
                  <p className="text-xs text-[#6b6275]">
                    Nenhum produto ou serviço encontrado.
                  </p>
                ) : null}
              </div>
            </>
          )}
          {showCategoryManager ? (
            <div
              className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 sm:items-center"
              onClick={() => setShowCategoryManager(false)}
            >
              <div
                className="w-full max-w-3xl max-h-[92svh] overflow-hidden rounded-3xl border border-white/70 bg-white/95 shadow-2xl shadow-black/20"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex max-h-[92svh] flex-col">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#730790]/10 px-4 py-5 sm:px-6">
                  <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                    Gerenciar categorias
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowCategoryManager(false)}
                    className="rounded-full border border-[#730790]/25 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                  >
                    Fechar
                  </button>
                </div>
                  <div className="flex-1 overflow-y-auto px-4 py-6 text-xs text-[#5f5668] sm:px-6">
                    <p className="text-xs text-[#5f5668]">
                      Crie, edite ou remova categorias para atribuir aos itens do catálogo.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                  {categoryCatalogItems.length === 0 ? (
                    <p className="text-xs text-[#6b6275]">
                      Nenhuma categoria cadastrada.
                    </p>
                  ) : (
                    categoryCatalogItems.map((item) => (
                      <span
                        key={item.id}
                        className="inline-flex items-center gap-2 rounded-full border border-[#730790]/20 bg-white/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                      >
                        {editingCategoryId === item.id ? (
                          <input
                            value={editingCategoryName}
                            onChange={(event) =>
                              setEditingCategoryName(event.target.value)
                            }
                            className="w-40 rounded-full border border-[#730790]/30 bg-white px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#2b2334]"
                          />
                        ) : (
                          <span>{item.name}</span>
                        )}
                        {editingCategoryId === item.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={updateCategory}
                              className="rounded-full border border-[#730790]/30 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                            >
                              Salvar
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCategoryId(null);
                                setEditingCategoryName("");
                              }}
                              className="rounded-full border border-[#d9d2e3] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCategoryId(item.id);
                                setEditingCategoryName(item.name);
                              }}
                              className="ml-1 inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#730790]/30 text-[#730790] transition hover:bg-[#730790]/10"
                              aria-label="Editar categoria"
                            >
                              <PencilIcon className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteCategory(item.id)}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-red-200 text-red-600 transition hover:bg-red-50"
                              aria-label="Excluir categoria"
                            >
                              <TrashIcon className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </span>
                    ))
                  )}
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-[#5f5668]">
                  <label className="flex flex-1 flex-col gap-2">
                    Nova categoria
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(event) => setNewCategoryName(event.target.value)}
                      placeholder="Ex: Paletes especiais"
                      className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={createCategory}
                    disabled={isSubmitting}
                    className="rounded-full bg-[#730790] px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.25em] text-white disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    Adicionar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
          ) : null}

          {isAdmin && activeTab === "Relatórios" && (
            <>
              {renderHeader(
                "Relatórios",
                "Envios do formulário: volume por período e interesses por produto/serviço."
              )}
              {renderFeedback()}
              {analyticsError ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                  {analyticsError}
                </div>
              ) : null}

              <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
                <div className="grid gap-4 lg:grid-cols-[1fr_auto] text-xs text-[#5f5668]">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                      Período
                    </p>
                    <p className="mt-2 text-sm text-[#5f5668]">
                      {analyticsReport
                        ? `${analyticsReport.fromDay} a ${analyticsReport.toDay}`
                        : "Selecione um período para carregar os dados."}
                    </p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
                    <label className="flex flex-col gap-2">
                      Data inicial
                      <input
                        type="date"
                        value={reportFromDay}
                        onChange={(event) => setReportFromDay(event.target.value)}
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                      />
                    </label>
                    <label className="flex flex-col gap-2">
                      Data final
                      <input
                        type="date"
                        value={reportToDay}
                        onChange={(event) => setReportToDay(event.target.value)}
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                      />
                    </label>
                    <label className="flex flex-col gap-2">
                      Período (dias)
                      <select
                        value={reportDays}
                        onChange={(event) => {
                          const next = Number(event.target.value) || 7;
                          setReportDays(next);
                          const now = Date.now();
                          setReportToDay(toDayStamp(new Date(now)));
                          setReportFromDay(
                            toDayStamp(new Date(now - (next - 1) * 24 * 60 * 60 * 1000))
                          );
                        }}
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                      >
                        <option value={7}>7 dias</option>
                        <option value={14}>14 dias</option>
                        <option value={30}>30 dias</option>
                        <option value={90}>90 dias</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={loadAnalytics}
                      className="h-11 rounded-2xl border border-[#730790]/25 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                    >
                      Atualizar
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Dashboard
                </p>
                <button
                  type="button"
                  onClick={() => toggleDashboard("admin_relatorios_overview")}
                  className="inline-flex items-center gap-2 rounded-full border border-[#730790]/25 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                >
                  {isDashboardCollapsed("admin_relatorios_overview") ? "Mostrar" : "Recolher"}
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`h-4 w-4 transition ${
                      isDashboardCollapsed("admin_relatorios_overview") ? "" : "rotate-180"
                    }`}
                    aria-hidden="true"
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
              </div>
              {!isDashboardCollapsed("admin_relatorios_overview") ? (
                <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  {[
                    {
                      label: "Formularios",
                      value: analyticsLoading ? "..." : String(reportTotals.quoteFormSubmits),
                    },
                    {
                      label: "Interesses únicos",
                      value: analyticsLoading ? "..." : String(reportInterests.unique),
                    },
                    {
                      label: "Visitantes únicos",
                      value: analyticsLoading ? "..." : String(reportTotals.uniqueVisitors),
                    },
                    {
                      label: "Sessões únicas",
                      value: analyticsLoading ? "..." : String(reportTotals.uniqueSessions),
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-lg shadow-[#2f173f]/10"
                    >
                      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                        {item.label}
                      </p>
                      <p className="mt-3 text-2xl font-semibold text-[#1d1824]">
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Gráficos
                </p>
                <button
                  type="button"
                  onClick={() => toggleDashboard("admin_relatorios_charts")}
                  className="inline-flex items-center gap-2 rounded-full border border-[#730790]/25 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                >
                  {isDashboardCollapsed("admin_relatorios_charts") ? "Mostrar" : "Recolher"}
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`h-4 w-4 transition ${
                      isDashboardCollapsed("admin_relatorios_charts") ? "" : "rotate-180"
                    }`}
                    aria-hidden="true"
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
              </div>
              {!isDashboardCollapsed("admin_relatorios_charts") ? (
                <div className="mt-4 grid gap-6 xl:grid-cols-2">
                  <StackedBarChart
                    title="Formulários por dia"
                    subtitle="Envios do formulário"
                    series={reportSeries}
                    stacks={[
                      {
                        label: "Formulário",
                        color: "rgba(115, 7, 144, 0.6)",
                        value: (entry) => entry.quoteFormSubmits,
                      },
                    ]}
                  />

                  <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                      <div>
                          <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                          Interesses do formulário
                        </h2>
                        <p className="mt-2 text-sm text-[#5f5668]">
                          Produtos/serviços mais solicitados no período.
                        </p>
                      </div>
                      <span className="rounded-full border border-[#730790]/15 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                        Total: {analyticsLoading ? "..." : reportInterests.total}
                      </span>
                    </div>

                    {analyticsLoading ? (
                      <p className="mt-6 text-xs text-[#6b6275]">Carregando interesses...</p>
                    ) : reportInterests.rows.length ? (
                      <div className="mt-6 space-y-3">
                        {reportInterests.rows.slice(0, 8).map((row) => {
                          const max = reportInterests.rows[0]?.count ?? 0;
                          const pct = max ? (row.count / max) * 100 : 0;
                          return (
                            <div
                              key={row.label}
                              className="rounded-2xl border border-[#730790]/10 bg-white/80 p-4"
                            >
                              <div className="flex items-center justify-between gap-3 text-sm">
                                <p className="font-semibold text-[#2b2334]">{row.label}</p>
                                <p className="font-semibold text-[#1d1824]">{row.count}</p>
                              </div>
                              <div className="mt-3 h-2 w-full rounded-full bg-[#730790]/10">
                                <div
                                  className="h-2 rounded-full bg-[#730790]"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="mt-6 text-xs text-[#6b6275]">
                        Nenhum formulário enviado neste período.
                      </p>
                    )}

                    {!analyticsLoading && reportInterests.rows.length ? (
                      <div className="mt-6 grid gap-4 sm:grid-cols-2">
                        <div className="rounded-2xl border border-[#730790]/10 bg-white/80 p-4">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                            Por pagina
                          </p>
                          <div className="mt-3 space-y-3 text-xs text-[#5f5668]">
                            {reportFormByPage.slice(0, 4).map((row) => {
                              const max = reportFormByPage[0]?.count ?? 0;
                              const pct = max ? (row.count / max) * 100 : 0;
                              return (
                                <div
                                  key={row.page}
                                  className="rounded-xl border border-[#730790]/10 bg-white/70 p-3"
                                >
                                  <div className="flex items-center justify-between gap-3">
                                    <span className="truncate font-semibold text-[#2b2334]">
                                      {row.page === "/" ? "Home" : row.page}
                                    </span>
                                    <span className="font-semibold text-[#1d1824]">
                                      {row.count}
                                    </span>
                                  </div>
                                  <div className="mt-2 h-2 w-full rounded-full bg-[#730790]/10">
                                    <div
                                      className="h-2 rounded-full bg-[#730790]"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                                    {row.pct ? `${row.pct.toFixed(1)}%` : "-"}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="rounded-2xl border border-[#730790]/10 bg-white/80 p-4">
                          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                            Por dispositivo
                          </p>
                          <div className="mt-3 space-y-3 text-xs text-[#5f5668]">
                            {reportFormByDevice.map((row) => {
                              const max = reportFormByDevice[0]?.count ?? 0;
                              const pct = max ? (row.count / max) * 100 : 0;
                              const label =
                                row.device === "desktop"
                                  ? "Desktop"
                                  : row.device === "mobile"
                                  ? "Mobile"
                                  : row.device;
                              return (
                                <div
                                  key={row.device}
                                  className="rounded-xl border border-[#730790]/10 bg-white/70 p-3"
                                >
                                  <div className="flex items-center justify-between gap-3">
                                    <span className="truncate font-semibold text-[#2b2334]">
                                      {label}
                                    </span>
                                    <span className="font-semibold text-[#1d1824]">
                                      {row.count}
                                    </span>
                                  </div>
                                  <div className="mt-2 h-2 w-full rounded-full bg-[#730790]/10">
                                    <div
                                      className="h-2 rounded-full bg-[#730790]"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                                    {row.pct ? `${row.pct.toFixed(1)}%` : "-"}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Leads
                </p>
                <button
                  type="button"
                  onClick={() => toggleDashboard("admin_relatorios_leads")}
                  className="inline-flex items-center gap-2 rounded-full border border-[#730790]/25 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                >
                  {isDashboardCollapsed("admin_relatorios_leads") ? "Mostrar" : "Recolher"}
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`h-4 w-4 transition ${
                      isDashboardCollapsed("admin_relatorios_leads") ? "" : "rotate-180"
                    }`}
                    aria-hidden="true"
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
              </div>

              {!isDashboardCollapsed("admin_relatorios_leads") ? (
                <div className="mt-4 rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                        Leads do formulário
                      </h2>
                      <p className="mt-2 text-sm text-[#5f5668]">
                        Visualize pessoa por pessoa e filtre por interesse.
                      </p>
                    </div>
                    <span className="rounded-full border border-[#730790]/15 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      {analyticsLoading
                        ? "Carregando..."
                        : `Mostrando ${filteredReportLeads.length} de ${reportFormLeads.length}`}
                    </span>
                  </div>

                  <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_260px_auto] lg:items-end">
                    <label className="flex flex-col gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                      Buscar
                      <input
                        value={reportLeadSearch}
                        onChange={(event) => setReportLeadSearch(event.target.value)}
                        placeholder="Nome, empresa, email, telefone..."
                        className="h-11 rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm font-normal tracking-normal text-[#2b2334] shadow-sm"
                      />
                    </label>

                    <label className="flex flex-col gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                      Interesse
                      <select
                        value={reportLeadInterestFilter}
                        onChange={(event) => setReportLeadInterestFilter(event.target.value)}
                        className="h-11 rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm font-normal tracking-normal text-[#2b2334] shadow-sm"
                      >
                        <option value="">Todos</option>
                        {reportLeadInterestOptions.slice(0, 200).map((label) => (
                          <option key={label} value={label}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <button
                      type="button"
                      onClick={exportReportLeadsCsv}
                      className="h-11 rounded-2xl border border-[#730790]/25 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790]"
                    >
                      Exportar CSV
                    </button>
                  </div>

                  {analyticsLoading ? (
                    <p className="mt-6 text-xs text-[#6b6275]">Carregando leads...</p>
                  ) : filteredReportLeads.length ? (
                    <>
                      <div className="mt-6 grid gap-3 sm:hidden">
                        {filteredReportLeads.map((lead) => (
                          <div
                            key={lead.id}
                            className="rounded-2xl border border-[#730790]/10 bg-white/80 p-4"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-[#2b2334]">
                                  {lead.leadName || "Lead"}
                                </p>
                                <p className="truncate text-xs text-[#6b6275]">
                                  {lead.leadCompany || lead.leadEmail || "-"}
                                </p>
                              </div>
                              <span className="shrink-0 rounded-full border border-[#730790]/15 bg-white/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                                {lead.ts ? new Date(lead.ts).toLocaleDateString("pt-BR") : lead.day}
                              </span>
                            </div>

                            <div className="mt-3 grid gap-1 text-xs text-[#5f5668]">
                              <p>
                                <span className="font-semibold text-[#2b2334]">Interesse:</span>{" "}
                                {lead.itemName || lead.itemId || "Não informado"}
                              </p>
                              <p>
                                <span className="font-semibold text-[#2b2334]">Contato:</span>{" "}
                                {[lead.leadEmail, lead.leadPhone].filter(Boolean).join("  |  ") || "-"}
                              </p>
                              <p>
                                <span className="font-semibold text-[#2b2334]">Cidade/UF:</span>{" "}
                                {[lead.leadCity, lead.leadState].filter(Boolean).join(" - ") || "-"}
                              </p>
                              {lead.leadMessage ? (
                                <p className="line-clamp-3">
                                  <span className="font-semibold text-[#2b2334]">Mensagem:</span>{" "}
                                  {lead.leadMessage}
                                </p>
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="mt-6 hidden overflow-x-auto sm:block">
                        <table className="min-w-[860px] w-full border-separate border-spacing-y-2 text-left text-xs">
                          <thead>
                            <tr className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[#730790]">
                              <th className="px-3">Data</th>
                              <th className="px-3">Nome</th>
                              <th className="px-3">Empresa</th>
                              <th className="px-3">Email</th>
                              <th className="px-3">Telefone</th>
                              <th className="px-3">Cidade/UF</th>
                              <th className="px-3">Interesse</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredReportLeads.map((lead) => (
                              <tr
                                key={lead.id}
                                className="rounded-2xl border border-[#730790]/10 bg-white/80 text-[#2b2334] shadow-sm"
                              >
                                <td className="px-3 py-3 font-semibold text-[#1d1824]">
                                  {lead.ts ? new Date(lead.ts).toLocaleString("pt-BR") : lead.day}
                                </td>
                                <td className="px-3 py-3">{lead.leadName || "-"}</td>
                                <td className="px-3 py-3">{lead.leadCompany || "-"}</td>
                                <td className="px-3 py-3">{lead.leadEmail || "-"}</td>
                                <td className="px-3 py-3">{lead.leadPhone || "-"}</td>
                                <td className="px-3 py-3">
                                  {[lead.leadCity, lead.leadState].filter(Boolean).join(" - ") || "-"}
                                </td>
                                <td className="px-3 py-3 font-semibold text-[#1d1824]">
                                  {lead.itemName || lead.itemId || "Não informado"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  ) : (
                    <p className="mt-6 text-xs text-[#6b6275]">
                      Nenhum lead encontrado para o período/filtragens selecionadas.
                    </p>
                  )}
                </div>
              ) : null}
            </>
          )}

          {isAdmin && activeTab === "Mapa de Calor" && (
            <>
              {renderHeader(
                "Mapa de Calor",
                "Visualize cliques nas páginas do site para identificar áreas de maior interesse."
              )}
              {renderFeedback()}
              {heatmapError ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                  {heatmapError}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Dashboard
                </p>
                <button
                  type="button"
                  onClick={() => toggleDashboard("admin_heatmap_dashboard")}
                  className="inline-flex items-center gap-2 rounded-full border border-[#730790]/25 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                >
                  {isDashboardCollapsed("admin_heatmap_dashboard") ? "Mostrar" : "Recolher"}
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`h-4 w-4 transition ${
                      isDashboardCollapsed("admin_heatmap_dashboard") ? "" : "rotate-180"
                    }`}
                    aria-hidden="true"
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
              </div>

              {!isDashboardCollapsed("admin_heatmap_dashboard") ? (
                <div className="mt-4 grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
                  <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div>
                        <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                          Heatmap de cliques
                        </h2>
                         <p className="mt-2 text-sm text-[#5f5668]">
                           Baseado em cliques nas páginas do site (marketing e catálogo).
                         </p>
                      </div>

                      <div className="flex flex-wrap items-end gap-3 text-xs text-[#5f5668]">
                        <label className="flex flex-col gap-2">
                          Página
                          <select
                            value={heatmapPage}
                            onChange={(event) =>
                              setHeatmapPage(event.target.value as HeatmapPage)
                            }
                            className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                          >
                            <option value="/">Home</option>
                            <option value="/catalogo">Catálogo</option>
                            <option value="/quem-somos">Quem Somos</option>
                            <option value="/paletes">Paletes</option>
                            <option value="/chapatex">Chapatex</option>
                            <option value="/produtos-e-servicos">Produtos e Serviços (legado)</option>
                            <option value="/cadastro/cliente">Cadastro (Cliente)</option>
                            <option value="/login/vendedor">Login (Vendedor)</option>
                            <option value="/login/cliente">Login (Cliente)</option>
                            <option value="/login/recuperar">Recuperar senha</option>
                            <option value="/login/administrador">Login (Administrador)</option>
                          </select>
                        </label>
                        <label className="flex flex-col gap-2">
                          Dispositivo
                          <select
                            value={heatmapDevice}
                            onChange={(event) =>
                              setHeatmapDevice(event.target.value as "desktop" | "mobile")
                            }
                            className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                          >
                            <option value="desktop">Desktop</option>
                            <option value="mobile">Mobile</option>
                          </select>
                        </label>
                        <label className="flex flex-col gap-2">
                          De
                          <input
                            type="date"
                            value={heatmapFromDay}
                            onChange={(event) => setHeatmapFromDay(event.target.value)}
                            className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                          />
                        </label>
                        <label className="flex flex-col gap-2">
                          Ate
                          <input
                            type="date"
                            value={heatmapToDay}
                            onChange={(event) => setHeatmapToDay(event.target.value)}
                            className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => setHeatSeed((prev) => prev + 1)}
                          className="rounded-full border border-[#730790]/25 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                        >
                          Atualizar
                        </button>
                      </div>
                    </div>

                    <div className="mt-6 overflow-hidden rounded-3xl border border-[#730790]/10 bg-white/80 p-4">
                      {heatmapLoading ? (
                        <p className="text-xs text-[#6b6275]">Carregando dados...</p>
                      ) : heatmapData ? (
                        <div className="grid gap-4 md:grid-cols-3">
                          <div className="rounded-2xl border border-[#730790]/10 bg-white/80 px-4 py-3 text-sm text-[#4f475b]">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                              Total de cliques
                            </p>
                            <p className="mt-2 text-2xl font-semibold text-[#1d1824]">
                              {heatmapData.hits ?? 0}
                            </p>
                          </div>
                          <div className="rounded-2xl border border-[#730790]/10 bg-white/80 px-4 py-3 text-sm text-[#4f475b]">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                              Pico (um ponto)
                            </p>
                            <p className="mt-2 text-2xl font-semibold text-[#1d1824]">
                              {heatmapData.max ?? 0}
                            </p>
                          </div>
                          <div className="rounded-2xl border border-[#730790]/10 bg-white/80 px-4 py-3 text-sm text-[#4f475b]">
                            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                              Areas com clique
                            </p>
                            <p className="mt-2 text-2xl font-semibold text-[#1d1824]">
                              {Object.values(heatmapData.counts ?? {}).filter((count) => count > 0).length}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-[#6b6275]">
                          Nenhum clique registrado ainda para este filtro.
                        </p>
                      )}

                      <p className="mt-4 text-[11px] text-[#5f5668]">
                        Para visualizar o mapa por cores, clique em "Visualizar mapa".
                      </p>
                    </div>
                  </div>

                  <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
                    <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                      Como usar
                    </h2>
                    <div className="mt-4 space-y-3 text-xs text-[#5f5668]">
                      <div className="rounded-2xl border border-[#730790]/10 bg-white/80 p-4">
                        Clique em áreas quentes para ajustar CTAs e ordem do conteúdo.
                      </div>
                      <div className="rounded-2xl border border-[#730790]/10 bg-white/80 p-4">
                        Compare desktop vs mobile para otimizar a dobra do site.
                      </div>
                      <div className="rounded-2xl border border-[#730790]/10 bg-white/80 p-4">
                        Combine com os envios do formulário para priorizar páginas e itens com maior demanda.
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-xs text-[#6b6275]">
                  Conteúdo recolhido. Clique em "Mostrar" para ver o dashboard.
                </p>
              )}
            </>
          )}

          </section>
      </main>

      <button
        type="button"
        onClick={() => {
          setMobileMenuOpen(false);
          setMobileActionsOpen(true);
        }}
        className="fixed bottom-6 right-24 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full border border-white/70 bg-white/90 text-[#730790] shadow-2xl shadow-[#2f173f]/20 transition hover:scale-105 md:hidden"
        aria-label="Abrir ações"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-6 w-6"
          aria-hidden="true"
        >
          <path d="M12 5v14" />
          <path d="M5 12h14" />
        </svg>
      </button>

      <button
        type="button"
        onClick={() => {
          setMobileActionsOpen(false);
          setMobileMenuOpen(true);
        }}
        className="fixed bottom-6 right-6 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#730790] text-white shadow-2xl shadow-[#730790]/40 transition hover:scale-105 md:hidden"
        aria-label="Abrir menu"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-6 w-6"
          aria-hidden="true"
        >
          <path d="M4 6h16" />
          <path d="M4 12h16" />
          <path d="M4 18h16" />
        </svg>
      </button>

      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[92svh] overflow-auto rounded-3xl border border-white/70 bg-white/95 p-6 shadow-2xl shadow-black/20"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Menu
                </p>
                <p className="mt-1 text-sm text-[#5f5668]">
                  {activeTab}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-full border border-[#730790]/25 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
              >
                Fechar
              </button>
            </div>

            <div className="mt-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
                Navegacao
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-semibold uppercase tracking-wide text-[#5f5668]">
                {navItems.map((item) => {
                  const isActive = activeTab === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setActiveTab(item);
                        setMobileMenuOpen(false);
                        try {
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        } catch {
                          // ignore
                        }
                      }}
                      className={`rounded-2xl border px-4 py-3 text-left transition ${
                        isActive
                          ? "border-[#730790]/40 bg-[#730790] text-white shadow-lg shadow-[#730790]/30"
                          : "border-[#730790]/15 bg-white/80 hover:border-[#730790]/50"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <NavIcon
                          path={navIconPaths[item]}
                          className={`h-4 w-4 ${isActive ? "text-white" : "text-[#730790]"}`}
                        />
                        <span className="leading-tight">{item}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 grid gap-3">
              <button
                type="button"
                aria-label="Alternar tema"
                aria-pressed={theme === "dark"}
                onClick={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
                className={`relative inline-flex h-12 w-full items-center justify-between rounded-2xl border px-4 text-sm font-semibold uppercase tracking-[0.2em] shadow-lg shadow-[#2f173f]/10 transition ${
                  theme === "dark"
                    ? "border-white/10 bg-[#1b1622] text-white"
                    : "border-[#730790]/20 bg-white/80 text-[#730790]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                    <path d="M12 3.5a.75.75 0 0 1 .75.75V6a.75.75 0 0 1-1.5 0V4.25A.75.75 0 0 1 12 3.5Zm0 14.5a.75.75 0 0 1 .75.75V20a.75.75 0 0 1-1.5 0v-1.75A.75.75 0 0 1 12 18Zm8.5-6a.75.75 0 0 1-.75.75H18a.75.75 0 0 1 0-1.5h1.75a.75.75 0 0 1 .75.75Zm-14.5 0a.75.75 0 0 1-.75.75H3.5a.75.75 0 0 1 0-1.5h1.75a.75.75 0 0 1 .75.75ZM12 8.25a3.75 3.75 0 1 1 0 7.5 3.75 3.75 0 0 1 0-7.5Z" />
                  </svg>
                  Tema
                </span>
                <span className="text-[11px] opacity-80">
                  {theme === "dark" ? "Escuro" : "Claro"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => signOutUser()}
                className="h-12 rounded-2xl bg-[#730790] px-5 text-[10px] font-semibold uppercase tracking-[0.25em] text-white shadow-lg shadow-[#730790]/30 transition hover:-translate-y-0.5 hover:bg-[#5c0576]"
              >
                Sair
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {mobileActionsOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 md:hidden"
          onClick={() => setMobileActionsOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[92svh] overflow-auto rounded-3xl border border-white/70 bg-white/95 p-6 shadow-2xl shadow-black/20"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Ações
                </p>
                <p className="mt-1 text-sm text-[#5f5668]">{activeTab}</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileActionsOpen(false)}
                className="rounded-full border border-[#730790]/25 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
              >
                Fechar
              </button>
            </div>

            <div className="mt-6 grid gap-2">
              {mobileQuickActions.length ? (
                mobileQuickActions.map((action, index) => (
                  <button
                    key={action.id}
                    type="button"
                    onClick={() => {
                      action.onClick();
                      setMobileActionsOpen(false);
                    }}
                    className={`rounded-2xl px-4 py-3 text-left text-xs font-semibold uppercase tracking-[0.25em] transition ${
                      index === 0
                        ? "bg-[#730790] text-white shadow-lg shadow-[#730790]/30"
                        : "border border-[#730790]/15 bg-white/80 text-[#2b2334] hover:border-[#730790]/40"
                    }`}
                  >
                    {action.label}
                  </button>
                ))
              ) : (
                <p className="text-xs text-[#6b6275]">
                  Nenhuma acao disponivel para esta aba.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {showReportExport ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 sm:items-center"
          onClick={() => setShowReportExport(false)}
        >
          <div
            className="w-full max-w-lg max-h-[92svh] overflow-auto rounded-3xl border border-white/70 bg-white/95 p-6 shadow-2xl shadow-black/20"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Relatórios
                </p>
                <h2 className="text-2xl font-semibold text-[#1d1824]">
                  Exportar relatório
                </h2>
                <p className="mt-2 text-sm text-[#5f5668]">
                  {analyticsReport
                    ? `${analyticsReport.fromDay} a ${analyticsReport.toDay}`
                    : "Carregue um período para exportar."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReportExport(false)}
                className="rounded-full border border-[#730790]/25 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
              >
                Fechar
              </button>
            </div>

            <div className="mt-6 grid gap-3 text-xs text-[#5f5668]">
              <button
                type="button"
                onClick={exportReportPdf}
                disabled={reportExporting || !analyticsReport}
                className="rounded-2xl bg-[#730790] px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.25em] text-white shadow-lg shadow-[#730790]/30 transition hover:-translate-y-0.5 hover:bg-[#5c0576]"
              >
                {reportExporting ? "Gerando PDF..." : "Baixar PDF"}
              </button>
            </div>

            <div className="mt-6 rounded-2xl border border-[#730790]/10 bg-white/80 p-4 text-xs text-[#6b6275]">
              O PDF respeita o período selecionado.
            </div>
          </div>
        </div>
      ) : null}

      {shipmentDetailsItem ? (
        <div
          className="fixed inset-0 z-[60] flex items-start justify-center bg-black/40 p-4 sm:items-center"
          onClick={() => setShipmentDetailsId(null)}
        >
          <div
            className="w-full max-w-6xl max-h-[92svh] overflow-hidden rounded-3xl border border-white/70 bg-white/95 shadow-2xl shadow-black/20"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex max-h-[92svh] flex-col">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#730790]/10 px-4 py-5 sm:px-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                    Envios
                  </p>
                  <h2 className="text-2xl font-semibold text-[#1d1824]">
                    Detalhes do envio
                  </h2>
                  <p className="mt-2 text-sm text-[#5f5668]">Código: {shipmentDetailsItem.code}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShipmentDetailsId(null)}
                  className="rounded-full border border-[#730790]/25 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                >
                  Fechar
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
                <div className="grid gap-3 rounded-2xl border border-[#730790]/10 bg-white/80 p-4 text-xs text-[#5f5668] sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      Cliente
                    </p>
                    <p className="mt-1 text-[#2b2334]">
                      {shipmentDetailsItem.clientId
                        ? clientLookup.get(shipmentDetailsItem.clientId) ?? shipmentDetailsItem.clientId
                        : "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      Vendedor
                    </p>
                    <p className="mt-1 text-[#2b2334]">
                      {resolveSellerLabel(shipmentDetailsItem.sellerId)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      Status
                    </p>
                    <p className="mt-1 text-[#2b2334]">{shipmentDetailsItem.status ?? "-"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      Entrega estimada
                    </p>
                    <p className="mt-1 text-[#2b2334]">{shipmentDetailsItem.eta ?? "-"}</p>
                  </div>
                </div>

                {shipmentDetailsItem.description ? (
                  <div className="mt-4 rounded-2xl border border-[#730790]/10 bg-white/80 p-4 text-xs text-[#5f5668]">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      Descrição
                    </p>
                    <p className="mt-2 text-sm text-[#2b2334]">{shipmentDetailsItem.description}</p>
                  </div>
                ) : null}

                <div className="mt-6 rounded-2xl border border-[#730790]/10 bg-white/80 p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                    Fotos do envio
                  </p>
                  {(shipmentDetailsItem.photos?.length ?? 0) > 0 ? (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {(shipmentDetailsItem.photos ?? []).map((path, index) => {
                        const src = path.startsWith("http") ? path : shipmentPhotoUrls[path];
                        return (
                          <button
                            key={`shipment-photo-${path}-${index}`}
                            type="button"
                            onClick={() => {
                              if (!src) return;
                              window.open(src, "_blank", "noopener");
                            }}
                            className="group relative h-32 overflow-hidden rounded-2xl border border-[#730790]/15 bg-[#f4f0f8] text-left"
                          >
                            {src ? (
                              <Image src={src} alt="Foto do envio" fill className="object-cover" />
                            ) : (
                              <div className="h-full w-full animate-pulse bg-[#730790]/10" />
                            )}
                            <span className="absolute left-2 top-2 rounded-full bg-white/80 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                              Foto
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-[#6b6275]">Nenhuma foto do envio.</p>
                  )}
                </div>

                <div className="mt-6 rounded-2xl border border-[#730790]/10 bg-white/80 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      Reportações de problema
                    </p>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                      {shipmentDetailsReports.filter((item) => !item.resolved).length} pendente(s)
                    </span>
                  </div>
                  {shipmentDetailsReports.length ? (
                    <div className="mt-3 space-y-3">
                      {shipmentDetailsReports.map((report) => {
                        const updating = issueUpdatingKey === `${shipmentDetailsItem.id}:${report.id}`;
                        return (
                          <div
                            key={report.id}
                            className="rounded-2xl border border-[#730790]/15 bg-white/90 p-3 text-xs text-[#5f5668]"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className={`rounded-full border px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.2em] ${
                                  report.resolved
                                    ? "border-[#2ecc71]/35 bg-[#2ecc71]/10 text-[#217a46]"
                                    : "border-[#d63031]/35 bg-[#d63031]/10 text-[#b02728]"
                                }`}
                              >
                                {report.resolved ? "Resolvida" : "Pendente"}
                              </span>
                              <span className="text-[10px] text-[#6b6275]">
                                {formatDateTime(report.createdAt)}
                              </span>
                            </div>
                            <p className="mt-2 text-sm text-[#2b2334]">
                              {report.description || "Problema reportado"}
                            </p>
                            {report.resolutionNote ? (
                              <p className="mt-2 text-[11px] text-[#217a46]">
                                Observação da resolução: {report.resolutionNote}
                              </p>
                            ) : null}
                            {(report.photos?.length ?? 0) > 0 ? (
                              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {(report.photos ?? []).map((path, index) => {
                                  const src = path.startsWith("http") ? path : shipmentPhotoUrls[path];
                                  return (
                                    <button
                                      key={`shipment-issue-photo-${report.id}-${path}-${index}`}
                                      type="button"
                                      onClick={() => {
                                        if (!src) return;
                                        window.open(src, "_blank", "noopener");
                                      }}
                                      className="group relative h-28 overflow-hidden rounded-2xl border border-[#d63031]/25 bg-[#fdf0f0] text-left"
                                    >
                                      {src ? (
                                        <Image src={src} alt="Foto de problema" fill className="object-cover" />
                                      ) : (
                                        <div className="h-full w-full animate-pulse bg-[#d63031]/10" />
                                      )}
                                      <span className="absolute left-2 top-2 rounded-full bg-white/80 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#d63031]">
                                        Problema
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            ) : null}
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleIssueResolutionToggle(
                                    shipmentDetailsItem.id,
                                    report.id,
                                    !report.resolved
                                  )
                                }
                                disabled={updating}
                                className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] disabled:cursor-not-allowed disabled:opacity-70 ${
                                  report.resolved
                                    ? "border border-[#d63031]/30 text-[#d63031]"
                                    : "bg-[#2ecc71] text-white"
                                }`}
                              >
                                {updating
                                  ? "Atualizando..."
                                  : report.resolved
                                    ? "Marcar pendente"
                                    : "Marcar resolvida"}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-[#6b6275]">
                      Nenhuma reportação registrada para este envio.
                    </p>
                  )}
                </div>

                <div className="mt-6 rounded-2xl border border-[#730790]/10 bg-white/80 p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                    Documentos
                  </p>
                  {shipmentDetailsItem.documents && shipmentDetailsItem.documents.length > 0 ? (
                    <div className="mt-3 flex flex-col gap-2">
                      {shipmentDetailsItem.documents.map((doc, index) => (
                        <button
                          key={`shipment-detail-doc-${doc.path}-${index}`}
                          type="button"
                          onClick={() => handleShipmentDocumentDownload(doc)}
                          className="flex items-center justify-between rounded-full border border-[#730790]/20 px-3 py-1 text-[11px] font-semibold text-[#730790]"
                        >
                          <span>{doc.name}</span>
                          <span>Download</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-[#6b6275]">Nenhum documento anexado.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {clientDetailsItem ? (
        <div
          className="fixed inset-0 z-[60] flex items-start justify-center bg-black/40 p-4 sm:items-center"
          onClick={() => setClientDetailsId(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[92svh] overflow-hidden rounded-3xl border border-white/70 bg-white/95 shadow-2xl shadow-black/20"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex max-h-[92svh] flex-col">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#730790]/10 px-4 py-5 sm:px-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                    Clientes
                  </p>
                  <h2 className="text-2xl font-semibold text-[#1d1824]">
                    Detalhes do cliente
                  </h2>
                  <p className="mt-2 text-sm text-[#5f5668]">
                    {clientDetailsItem.razaoSocial || clientDetailsItem.company || "Cliente"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setClientDetailsId(null)}
                  className="rounded-full border border-[#730790]/25 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                >
                  Fechar
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
                <div className="grid gap-3 rounded-2xl border border-[#730790]/10 bg-white/80 p-4 text-xs text-[#5f5668] sm:grid-cols-2">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      Responsável
                    </p>
                    <p className="mt-1 text-[#2b2334]">
                      {clientDetailsItem.responsavel || clientDetailsItem.name || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      Vendedor
                    </p>
                    <p className="mt-1 text-[#2b2334]">
                      {resolveSellerLabel(clientDetailsItem.sellerId)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      CNPJ
                    </p>
                    <p className="mt-1 text-[#2b2334]">{clientDetailsItem.cnpj || "-"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      Status
                    </p>
                    <p className="mt-1 text-[#2b2334]">{clientDetailsItem.status || "-"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      E-mail
                    </p>
                    <p className="mt-1 text-[#2b2334]">{clientDetailsItem.email || "-"}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      Telefone
                    </p>
                    <p className="mt-1 text-[#2b2334]">
                      {clientDetailsItem.telefone || clientDetailsItem.phone || "-"}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      Endereço
                    </p>
                    <p className="mt-1 text-[#2b2334]">
                      {clientDetailsItem.endereco || clientDetailsItem.city || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      Criado em
                    </p>
                    <p className="mt-1 text-[#2b2334]">{formatDate(clientDetailsItem.createdAt)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      Atualizado em
                    </p>
                    <p className="mt-1 text-[#2b2334]">{formatDate(clientDetailsItem.updatedAt)}</p>
                  </div>
                </div>

                {clientDetailsItem.notes ? (
                  <div className="mt-4 rounded-2xl border border-[#730790]/10 bg-white/80 p-4 text-xs text-[#5f5668]">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      Observações
                    </p>
                    <p className="mt-2 text-sm text-[#2b2334]">{clientDetailsItem.notes}</p>
                  </div>
                ) : null}

                <div className="mt-6 flex flex-wrap gap-2">
                  {clientDetailsWaLink ? (
                    <a
                      href={clientDetailsWaLink}
                      target="_blank"
                      rel="noopener"
                      className="rounded-full border border-[#2ecc71]/30 bg-white/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#217a46]"
                    >
                      WhatsApp
                    </a>
                  ) : null}
                  {clientDetailsItem.email ? (
                    <a
                      href={`mailto:${clientDetailsItem.email}`}
                      className="rounded-full border border-[#730790]/25 bg-white/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                    >
                      Email
                    </a>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setClientDetailsId(null);
                      setShowClientDirectory(false);
                      startEditClient(clientDetailsItem);
                    }}
                    className="ml-auto rounded-full border border-[#730790]/25 bg-white/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                  >
                    Editar
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {showClientDirectory ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 sm:items-center"
          onClick={() => setShowClientDirectory(false)}
        >
          <div
            className="w-full max-w-6xl max-h-[92svh] overflow-hidden rounded-3xl border border-white/70 bg-white/95 shadow-2xl shadow-black/20"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex max-h-[92svh] flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#730790]/10 px-4 py-5 sm:px-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                    Clientes
                  </p>
                  <h2 className="text-2xl font-semibold text-[#1d1824]">
                    Lista completa
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowClientDirectory(false)}
                  className="rounded-full border border-[#730790]/25 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                >
                  Fechar
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
                <div className="flex flex-wrap items-end gap-3 text-xs text-[#5f5668]">
                  <label className="flex flex-col gap-2">
                    Status
                    <select
                      value={clientStatusFilter}
                      onChange={(event) => setClientStatusFilter(event.target.value)}
                      className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                    >
                      {clientStatusOptions.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>
                  {isAdmin ? (
                    <label className="flex flex-col gap-2">
                      Vendedor
                      <select
                        value={clientSellerFilter}
                        onChange={(event) => setClientSellerFilter(event.target.value)}
                        className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                      >
                        {sellerFilterOptions.map((option) => (
                          <option key={option} value={option}>
                            {option === "Todos" ? "Todos" : resolveSellerLabel(option)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  <label className="flex flex-1 flex-col gap-2">
                    Buscar
                    <input
                      value={clientDirectorySearch}
                      onChange={(event) => setClientDirectorySearch(event.target.value)}
                      placeholder="Razao social, responsavel, e-mail, CNPJ, vendedor..."
                      className="rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setClientStatusFilter("Todos");
                      setClientSellerFilter("Todos");
                      setClientDirectorySearch("");
                    }}
                    className="rounded-full border border-[#730790]/25 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                  >
                    Limpar
                  </button>
                </div>

                <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {clientDirectoryItems.map((client) => {
                    const waLink = buildWhatsAppLink(client.telefone ?? client.phone);
                    const label = formatClientLabel(client);
                    const sub = client.responsavel || client.name || client.email || "-";
                    return (
                      <div
                        key={client.id}
                        className="rounded-3xl border border-[#730790]/10 bg-white/90 p-4 text-sm text-[#4f475b]"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold text-[#2b2334]">{label}</p>
                            <p className="text-xs text-[#6b6275]">{sub}</p>
                            {isAdmin ? (
                              <p className="mt-1 text-xs text-[#6b6275]">
                                Vendedor: {resolveSellerLabel(client.sellerId)}
                              </p>
                            ) : null}
                            {client.cnpj ? (
                              <p className="mt-1 text-xs text-[#6b6275]">
                                CNPJ: {client.cnpj}
                              </p>
                            ) : null}
                            {client.telefone || client.phone ? (
                              <p className="mt-1 text-xs text-[#6b6275]">
                                Tel: {client.telefone ?? client.phone}
                              </p>
                            ) : null}
                            {client.email ? (
                              <p className="mt-1 text-xs text-[#6b6275]">
                                Email: {client.email}
                              </p>
                            ) : null}
                            {client.endereco ? (
                              <p className="mt-1 text-xs text-[#6b6275] line-clamp-2">
                                Endereco: {client.endereco}
                              </p>
                            ) : null}
                          </div>
                          <span
                            className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] ${
                              client.status === "Ativo"
                                ? "bg-[#730790]/10 text-[#730790]"
                                : "bg-[#f6b93b]/15 text-[#a46b00]"
                            }`}
                          >
                            {client.status ?? "-"}
                          </span>
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2">
                          {waLink ? (
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noopener"
                              className="rounded-full border border-[#2ecc71]/30 bg-white/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#217a46]"
                            >
                              WhatsApp
                            </a>
                          ) : (
                            <span className="rounded-full border border-[#d9d2e3] bg-white/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                              WhatsApp -
                            </span>
                          )}
                          {client.email ? (
                            <a
                              href={`mailto:${client.email}`}
                              className="rounded-full border border-[#730790]/25 bg-white/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                            >
                              Email
                            </a>
                          ) : (
                            <span className="rounded-full border border-[#d9d2e3] bg-white/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                              Email -
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setClientDetailsId(client.id)}
                            className="rounded-full border border-[#730790]/25 bg-white/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                          >
                            Detalhes
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowClientDirectory(false);
                              startEditClient(client);
                            }}
                            className="ml-auto rounded-full border border-[#730790]/25 bg-white/90 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                          >
                            Editar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {!loading && clientDirectoryItems.length === 0 ? (
                    <p className="text-xs text-[#6b6275]">Nenhum Cliente encontrado.</p>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}






