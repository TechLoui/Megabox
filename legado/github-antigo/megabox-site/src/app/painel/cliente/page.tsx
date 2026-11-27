"use client";

import Image from "next/image";
import Link from "next/link";
import { type CSSProperties, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";

type ClientShipment = {
  id: string;
  code: string;
  status?: string;
  eta?: string;
  description?: string;
  photos?: string[];
  issueReports?: ShipmentIssueReport[];
  issueDescription?: string;
  issuePhotos?: string[];
  documents?: Array<{
    name: string;
    path: string;
    contentType?: string;
    size?: number;
    uploadedAt?: string;
  }>;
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

type ShipmentStatus = {
  id: string;
  name: string;
  isInitial?: boolean;
  isFinal?: boolean;
  color?: string;
};

type ClientBranch = {
  id: string;
  accountId?: string;
  branchName?: string;
  isMainBranch?: boolean;
  responsavel?: string;
  razaoSocial?: string;
  cnpj?: string;
  endereco?: string;
  city?: string;
  telefone?: string;
  email?: string;
  status?: string;
  notes?: string;
  sellerId?: string;
};

type BranchForm = {
  branchName: string;
  razaoSocial: string;
  cnpj: string;
  city: string;
  endereco: string;
  responsavel: string;
  telefone: string;
};

const normalizeStatusName = (value?: string) => value?.trim().toLowerCase() ?? "";
const formatBranchLabel = (branch?: ClientBranch | null) => {
  if (!branch) return "";
  const base =
    branch.branchName ||
    branch.razaoSocial ||
    branch.city ||
    branch.cnpj ||
    branch.id;
  const city = branch.city ? ` - ${branch.city}` : "";
  return `${base}${city}`;
};
const emptyBranchForm = (): BranchForm => ({
  branchName: "",
  razaoSocial: "",
  cnpj: "",
  city: "",
  endereco: "",
  responsavel: "",
  telefone: "",
});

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

const summarizeIssueReports = (reports: ShipmentIssueReport[]) => {
  const current = reports.find((item) => !item.resolved) ?? reports[0];
  return {
    issueDescription: current?.description ?? "",
    issuePhotos: current?.photos ?? [],
    unresolvedCount: reports.filter((item) => !item.resolved).length,
  };
};

const formatIssueDateTime = (value?: string) => {
  if (!value) return "-";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("pt-BR");
};

const normalizeShipmentItem = (item: Record<string, unknown>): ClientShipment => {
  const issueReports = normalizeShipmentIssueReports(item);
  const summary = summarizeIssueReports(issueReports);
  return {
    ...(item as ClientShipment),
    issueReports,
    issueDescription: summary.issueDescription,
    issuePhotos: summary.issuePhotos,
  };
};

const apiBase = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:8080";

export default function ClientPanelPage() {
  const { getToken, signOutUser, user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const forceBranchSelection = searchParams.get("selectBranch") === "1";
  const queryBranchId = searchParams.get("branchId") ?? "";
  const [shipments, setShipments] = useState<ClientShipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [branchDataLoading, setBranchDataLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("Resumo");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsedDashboards, setCollapsedDashboards] = useState<
    Record<string, boolean>
  >({});
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [clientProfile, setClientProfile] = useState<Record<string, string>>({});
  const [shipmentStatuses, setShipmentStatuses] = useState<ShipmentStatus[]>([]);
  const [shipmentFilterStatus, setShipmentFilterStatus] = useState("Todos");
  const [shipmentFilterQuery, setShipmentFilterQuery] = useState("");
  const [shipmentFilterFrom, setShipmentFilterFrom] = useState("");
  const [shipmentFilterTo, setShipmentFilterTo] = useState("");
  const [selectedShipment, setSelectedShipment] = useState<ClientShipment | null>(
    null
  );
  const [detailMedia, setDetailMedia] = useState<{
    photos: Array<{ path: string; url: string }>;
    docs: Array<{ path: string; url: string; name: string }>;
  }>({ photos: [], docs: [] });
  const [detailLoading, setDetailLoading] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [reportShipmentId, setReportShipmentId] = useState<string | null>(null);
  const [reportEditingId, setReportEditingId] = useState<string | null>(null);
  const [reportDescription, setReportDescription] = useState("");
  const [reportExistingPhotos, setReportExistingPhotos] = useState<string[]>([]);
  const [reportFiles, setReportFiles] = useState<File[]>([]);
  const [branches, setBranches] = useState<ClientBranch[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState("");
  const [branchPickerOpen, setBranchPickerOpen] = useState(false);
  const [branchPickerDraftId, setBranchPickerDraftId] = useState("");
  const [branchFormOpen, setBranchFormOpen] = useState(false);
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [branchForm, setBranchForm] = useState<BranchForm>(emptyBranchForm());
  const [branchSubmitting, setBranchSubmitting] = useState(false);

  const isDashboardCollapsed = (key: string) => Boolean(collapsedDashboards[key]);
  const toggleDashboard = (key: string) => {
    setCollapsedDashboards((prev) => ({
      ...prev,
      [key]: !(prev[key] ?? false),
    }));
  };

  const fetchWithToken = useCallback(
    async (url: string, options: RequestInit = {}) => {
      const token = await getToken();
      if (!token) throw new Error("Sem token");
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

  const selectedBranch = useMemo(
    () => branches.find((item) => item.id === selectedBranchId) ?? null,
    [branches, selectedBranchId]
  );
  const selectedBranchLabel = useMemo(() => formatBranchLabel(selectedBranch), [selectedBranch]);

  const loadShipmentStatuses = useCallback(async () => {
    const statusesRes = await fetchWithToken(`${apiBase}/api/shipment-statuses`);
    if (!statusesRes.ok) {
      setShipmentStatuses([]);
      return;
    }
    const data = await statusesRes.json();
    const items = (data.items ?? [])
      .map((item: ShipmentStatus) => ({
        id: item.id ?? "",
        name: item.name ?? "",
        isInitial: item.isInitial ?? false,
        isFinal: item.isFinal ?? false,
        color: item.color ?? "",
      }))
      .filter((item: ShipmentStatus) => item.id && item.name);
    setShipmentStatuses(items);
  }, [fetchWithToken]);

  const loadBranches = useCallback(async () => {
    const res = await fetchWithToken(`${apiBase}/api/clients/me/branches`);
    if (!res.ok) {
      throw new Error("Falha ao carregar filiais");
    }
    const data = await res.json();
    const items: ClientBranch[] = (Array.isArray(data?.items) ? data.items : [])
      .map((item: any) => ({
        id: String(item?.id ?? ""),
        accountId: item?.accountId ?? "",
        branchName: item?.branchName ?? item?.razaoSocial ?? item?.company ?? "",
        isMainBranch: Boolean(item?.isMainBranch),
        responsavel: item?.responsavel ?? item?.name ?? "",
        razaoSocial: item?.razaoSocial ?? item?.company ?? "",
        cnpj: item?.cnpj ?? "",
        endereco: item?.endereco ?? item?.city ?? "",
        city: item?.city ?? item?.endereco ?? "",
        telefone: item?.telefone ?? item?.phone ?? "",
        email: item?.email ?? user?.email ?? "",
        status: item?.status ?? "",
        notes: item?.notes ?? "",
        sellerId: item?.sellerId ?? "",
      }))
      .filter((item: ClientBranch) => item.id);
    items.sort((a, b) => {
      const aMain = a.isMainBranch ? 1 : 0;
      const bMain = b.isMainBranch ? 1 : 0;
      if (aMain !== bMain) return bMain - aMain;
      return formatBranchLabel(a).localeCompare(formatBranchLabel(b));
    });
    setBranches(items);
    return items;
  }, [fetchWithToken, user?.email]);

  const loadBranchData = useCallback(
    async (branchId: string) => {
      if (!branchId) {
        setShipments([]);
        setClientProfile({});
        return [] as ClientShipment[];
      }
      let shipmentItems: ClientShipment[] = [];
      const [shipmentsRes, profileRes] = await Promise.all([
        fetchWithToken(`${apiBase}/api/shipments?branchId=${encodeURIComponent(branchId)}`),
        fetchWithToken(`${apiBase}/api/clients/me?branchId=${encodeURIComponent(branchId)}`),
      ]);

      if (shipmentsRes.ok) {
        const data = await shipmentsRes.json();
        shipmentItems = Array.isArray(data?.items)
          ? data.items.map((item: Record<string, unknown>) => normalizeShipmentItem(item))
          : [];
        setShipments(shipmentItems);
      } else {
        setShipments([]);
      }

      if (profileRes.ok) {
        const data = await profileRes.json();
        setClientProfile({
          branchName: data?.branchName ?? data?.razaoSocial ?? data?.company ?? "",
          responsavel: data?.responsavel ?? data?.responsavel_nome ?? data?.name ?? "",
          razaoSocial: data?.razaoSocial ?? data?.razao_social ?? data?.company ?? "",
          cnpj: data?.cnpj ?? data?.cnpj_numero ?? "",
          endereco: data?.endereco ?? data?.endereco_completo ?? data?.city ?? "",
          city: data?.city ?? data?.endereco ?? "",
          telefone: data?.telefone ?? data?.phone ?? "",
          email: data?.email ?? user?.email ?? "",
          status: data?.status ?? "",
        });
      }
      return shipmentItems;
    },
    [fetchWithToken, user?.email]
  );

  useEffect(() => {
    let isMounted = true;

    const loadInitialData = async () => {
      setLoading(true);
      try {
        const [nextBranches] = await Promise.all([loadBranches(), loadShipmentStatuses()]);

        if (!isMounted) return;

        if (!nextBranches.length) {
          setSelectedBranchId("");
          setBranchPickerDraftId("");
          return;
        }

        let preferredBranchId = "";
        if (queryBranchId && nextBranches.some((item) => item.id === queryBranchId)) {
          preferredBranchId = queryBranchId;
        }
        if (!preferredBranchId && user?.uid) {
          try {
            const saved = localStorage.getItem(`megabox:selected-branch:${user.uid}`);
            if (saved && nextBranches.some((item) => item.id === saved)) {
              preferredBranchId = saved;
            }
          } catch {
            // ignore
          }
        }
        if (!preferredBranchId) {
          preferredBranchId = nextBranches[0].id;
        }

        setSelectedBranchId(preferredBranchId);
        setBranchPickerDraftId(preferredBranchId);

        if (forceBranchSelection) {
          setBranchPickerOpen(true);
          router.replace("/painel/cliente");
        }
      } catch {
        if (isMounted) {
          setActionError("Não foi possível carregar os dados do cliente.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadInitialData();
    return () => {
      isMounted = false;
    };
  }, [
    forceBranchSelection,
    loadBranches,
    loadShipmentStatuses,
    queryBranchId,
    router,
    user?.uid,
  ]);

  useEffect(() => {
    if (!selectedBranchId) return;
    let isMounted = true;
    const run = async () => {
      setBranchDataLoading(true);
      try {
        await loadBranchData(selectedBranchId);
      } catch {
        if (isMounted) {
          setActionError("Não foi possível carregar os envios da filial selecionada.");
        }
      } finally {
        if (isMounted) setBranchDataLoading(false);
      }
    };
    run();
    return () => {
      isMounted = false;
    };
  }, [loadBranchData, selectedBranchId]);

  useEffect(() => {
    if (!selectedBranchId || !user?.uid) return;
    try {
      localStorage.setItem(`megabox:selected-branch:${user.uid}`, selectedBranchId);
    } catch {
      // ignore
    }
  }, [selectedBranchId, user?.uid]);

  useEffect(() => {
    if (user?.email && !clientProfile.email) {
      setClientProfile((prev) => ({ ...prev, email: user.email ?? "" }));
    }
  }, [user?.email, clientProfile.email]);

  const stats = useMemo(() => {
    const inTransit = shipments.filter((s) => s.status === "Em transito").length;
    const pending = shipments.filter((s) => s.status === "Aguardando confirmacao").length;
    const delivered = shipments.filter((s) => s.status === "Entregue").length;
    const issues = shipments.filter((s) =>
      normalizeShipmentIssueReports(s as unknown as Record<string, unknown>).some(
        (item) => !item.resolved
      )
    ).length;
    return {
      total: shipments.length,
      inTransit,
      pending,
      delivered,
      issues,
    };
  }, [shipments]);

  const statusSummary = useMemo(() => {
    return shipmentStatuses.map((status) => ({
      name: status.name,
      count: shipments.filter((s) => s.status === status.name).length,
      isInitial: status.isInitial ?? false,
      isFinal: status.isFinal ?? false,
      color: status.color,
    }));
  }, [shipmentStatuses, shipments]);

  const finalStatusName = useMemo(
    () => shipmentStatuses.find((status) => status.isFinal)?.name ?? "Entregue",
    [shipmentStatuses]
  );

  const statusColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    shipmentStatuses.forEach((status) => {
      const key = normalizeStatusName(status.name);
      if (status.color && key) {
        map[key] = status.color;
      }
    });
    return map;
  }, [shipmentStatuses]);

  const getStatusPillStyle = (status?: string): CSSProperties => {
    if (!status) return {};
    const color = statusColorMap[normalizeStatusName(status)];
    if (!color) return {};
    return {
      backgroundColor: `${color}1A`,
      color,
      borderColor: `${color}55`,
    };
  };

  const updateShipment = async (id: string, payload: Record<string, unknown>) => {
    setActionError(null);
    setActionMessage(null);
    setActionLoading(id);
    try {
      const res = await fetchWithToken(`${apiBase}/api/shipments/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error("update failed");
      }
      const updated = shipments.map((item) =>
        item.id === id ? { ...item, ...payload } : item
      );
      setShipments(updated);
      setActionMessage("Atualizado com sucesso.");
      return true;
    } catch {
      setActionError("Não foi possível atualizar o envio.");
      return false;
    } finally {
      setActionLoading(null);
    }
  };

  const parseDateValue = (value?: string) => {
    if (!value) return null;
    if (value.includes("/")) {
      const parts = value.split("/");
      if (parts.length === 3) {
        const [dd, mm, yyyy] = parts;
        const parsed = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
        return Number.isNaN(parsed.getTime()) ? null : parsed;
      }
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  const filteredShipments = useMemo(() => {
    return shipments.filter((shipment) => {
      if (
        shipmentFilterStatus !== "Todos" &&
        shipment.status !== shipmentFilterStatus
      ) {
        return false;
      }
      if (shipmentFilterQuery.trim()) {
        const query = shipmentFilterQuery.trim().toLowerCase();
        const haystack = `${shipment.code ?? ""} ${shipment.description ?? ""}`.toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      if (shipmentFilterFrom || shipmentFilterTo) {
        const eta = parseDateValue(shipment.eta);
        if (!eta) return false;
        if (shipmentFilterFrom) {
          const fromDate = new Date(shipmentFilterFrom);
          if (eta < fromDate) return false;
        }
        if (shipmentFilterTo) {
          const toDate = new Date(shipmentFilterTo);
          toDate.setHours(23, 59, 59, 999);
          if (eta > toDate) return false;
        }
      }
      return true;
    });
  }, [
    shipments,
    shipmentFilterStatus,
    shipmentFilterQuery,
    shipmentFilterFrom,
    shipmentFilterTo,
  ]);

  const fileToBase64 = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") {
          reject(new Error("invalid file"));
          return;
        }
        const base64 = reader.result.split(",")[1] ?? "";
        resolve(base64);
      };
      reader.onerror = () => reject(new Error("read error"));
      reader.readAsDataURL(file);
    });

  const handleConfirm = (id: string) =>
    updateShipment(id, {
      status: finalStatusName,
      confirmedAt: new Date().toISOString(),
    });

  const handleReport = (id: string, report?: ShipmentIssueReport) => {
    setReportShipmentId(id);
    setReportEditingId(report?.id ?? null);
    setReportDescription(report?.description ?? "");
    setReportExistingPhotos(Array.isArray(report?.photos) ? report.photos : []);
    setReportFiles([]);
  };

  const closeReportModal = () => {
    setReportShipmentId(null);
    setReportEditingId(null);
    setReportDescription("");
    setReportExistingPhotos([]);
    setReportFiles([]);
  };

  const handleReportSubmit = async () => {
    if (!reportShipmentId) return;
    const trimmedDescription = reportDescription.trim();
    if (reportFiles.length > 3) {
      setActionError("Envie no maximo 3 fotos.");
      return;
    }
    if (!trimmedDescription && reportExistingPhotos.length === 0 && reportFiles.length === 0) {
      setActionError("Descreva o problema ou envie ao menos uma foto.");
      return;
    }
    setActionError(null);
    setActionMessage(null);
    setActionLoading(reportShipmentId);
    try {
      const uploadedPaths: string[] = [];
      for (const file of reportFiles) {
        const base64 = await fileToBase64(file);
        const directRes = await fetchWithToken(`${apiBase}/api/uploads/direct`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            filename: file.name,
            contentType: file.type || "application/octet-stream",
            path: `shipments/${reportShipmentId}/issues/${Date.now()}-${file.name}`,
            data: base64,
          }),
        });
        if (!directRes.ok) {
          throw new Error("upload failed");
        }
        const direct = await directRes.json();
        const storagePath = direct.path;
        uploadedPaths.push(storagePath);
        await fetchWithToken(`${apiBase}/api/uploads/complete`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            path: storagePath,
            contentType: file.type || "application/octet-stream",
            size: file.size,
            relatedType: "shipment-issue",
            relatedId: reportShipmentId,
            description: trimmedDescription,
          }),
        });
      }

      const nextPhotos = [...reportExistingPhotos, ...uploadedPaths];
      const endpoint = reportEditingId
        ? `${apiBase}/api/shipments/${reportShipmentId}/issues/${reportEditingId}`
        : `${apiBase}/api/shipments/${reportShipmentId}/issues`;
      const res = await fetchWithToken(endpoint, {
        method: reportEditingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: trimmedDescription,
          photos: nextPhotos,
        }),
      });
      if (!res.ok) {
        throw new Error("issue report failed");
      }

      let refreshedShipment: ClientShipment | null = null;
      if (selectedBranchId) {
        const refreshedItems = await loadBranchData(selectedBranchId);
        refreshedShipment =
          refreshedItems.find((item) => item.id === reportShipmentId) ?? null;
      }
      if (selectedShipment?.id === reportShipmentId && refreshedShipment) {
        await openDetails(refreshedShipment);
      }

      setActionMessage(
        reportEditingId
          ? "Reportação atualizada com sucesso."
          : "Problema reportado com sucesso."
      );
      closeReportModal();
    } catch {
      setActionError("Não foi possível registrar o problema.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteReport = async (shipmentId: string, issueId: string) => {
    if (!window.confirm("Deseja excluir esta reportação?")) return;

    setActionError(null);
    setActionMessage(null);
    setActionLoading(shipmentId);
    try {
      const res = await fetchWithToken(`${apiBase}/api/shipments/${shipmentId}/issues/${issueId}`, {
        method: "DELETE",
      });
      if (!res.ok && res.status !== 204) {
        throw new Error("delete issue failed");
      }

      let refreshedShipment: ClientShipment | null = null;
      if (selectedBranchId) {
        const refreshedItems = await loadBranchData(selectedBranchId);
        refreshedShipment =
          refreshedItems.find((item) => item.id === shipmentId) ?? null;
      }
      if (selectedShipment?.id === shipmentId && refreshedShipment) {
        await openDetails(refreshedShipment);
      }

      setActionMessage("Reportação removida.");
    } catch {
      setActionError("Não foi possível excluir a reportação.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleDocumentDownload = async (path: string) => {
    if (!path) return;
    try {
      const res = await fetchWithToken(`${apiBase}/api/uploads/signed-url`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path, action: "read" }),
      });
      if (!res.ok) throw new Error("download failed");
      const data = await res.json();
      window.open(data.url, "_blank", "noopener");
    } catch {
      setActionError("Não foi possível baixar o documento.");
    }
  };

  const resolveMedia = useCallback(
    async (paths: string[]) => {
      const resolved: Array<{ path: string; url: string }> = [];
      for (const path of paths) {
        if (!path) continue;
        if (path.startsWith("http")) {
          resolved.push({ path, url: path });
          continue;
        }
        const res = await fetchWithToken(`${apiBase}/api/uploads/signed-url`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path, action: "read" }),
        });
        if (res.ok) {
          const data = await res.json();
          resolved.push({ path, url: data.url });
        }
      }
      return resolved;
    },
    [fetchWithToken]
  );

  const openDetails = async (shipment: ClientShipment) => {
    const normalizedShipment = normalizeShipmentItem(shipment as unknown as Record<string, unknown>);
    setSelectedShipment(normalizedShipment);
    setDetailLoading(true);
    try {
      const issueReports = normalizeShipmentIssueReports(
        normalizedShipment as unknown as Record<string, unknown>
      );
      const issuePaths = issueReports.flatMap((report) => report.photos ?? []);
      const photoPaths = Array.from(new Set([...(normalizedShipment.photos ?? []), ...issuePaths]));
      const photos = await resolveMedia(photoPaths);
      const docs = await resolveMedia(
        (normalizedShipment.documents ?? []).map((doc) => doc.path)
      );
      const docsMap = new Map(docs.map((item) => [item.path, item.url]));
      setDetailMedia({
        photos,
        docs: (normalizedShipment.documents ?? []).map((doc) => ({
          name: doc.name,
          path: doc.path,
          url: docsMap.get(doc.path) ?? "",
        })),
      });
    } catch {
      setActionError("Não foi possível carregar os anexos.");
    } finally {
      setDetailLoading(false);
    }
  };

  const openCreateBranchForm = () => {
    setEditingBranchId(null);
    setBranchForm({
      branchName: "",
      razaoSocial: clientProfile.razaoSocial ?? "",
      cnpj: "",
      city: "",
      endereco: "",
      responsavel: clientProfile.responsavel ?? "",
      telefone: clientProfile.telefone ?? "",
    });
    setBranchFormOpen(true);
  };

  const openEditBranchForm = (branch: ClientBranch) => {
    setEditingBranchId(branch.id);
    setBranchForm({
      branchName: branch.branchName ?? "",
      razaoSocial: branch.razaoSocial ?? "",
      cnpj: branch.cnpj ?? "",
      city: branch.city ?? "",
      endereco: branch.endereco ?? "",
      responsavel: branch.responsavel ?? "",
      telefone: branch.telefone ?? "",
    });
    setBranchFormOpen(true);
    setActiveTab("Filiais");
  };

  const refreshBranchesAfterSave = async (preferredId?: string) => {
    const nextBranches = await loadBranches();
    if (!nextBranches.length) {
      setSelectedBranchId("");
      setBranchPickerDraftId("");
      return;
    }
    const nextId =
      (preferredId && nextBranches.some((item) => item.id === preferredId) ? preferredId : "") ||
      (selectedBranchId && nextBranches.some((item) => item.id === selectedBranchId)
        ? selectedBranchId
        : nextBranches[0].id);
    setSelectedBranchId(nextId);
    setBranchPickerDraftId(nextId);
  };

  const saveBranch = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!branchForm.branchName.trim() || !branchForm.cnpj.trim() || !branchForm.city.trim()) {
      setActionError("Informe nome da filial, CNPJ e cidade.");
      return;
    }

    setActionError(null);
    setActionMessage(null);
    setBranchSubmitting(true);

    try {
      const payload = {
        branchName: branchForm.branchName.trim(),
        razaoSocial: branchForm.razaoSocial.trim(),
        cnpj: branchForm.cnpj.trim(),
        city: branchForm.city.trim(),
        endereco: branchForm.endereco.trim(),
        responsavel: branchForm.responsavel.trim(),
        telefone: branchForm.telefone.trim(),
      };

      let preferredId = editingBranchId ?? undefined;
      if (editingBranchId) {
        const res = await fetchWithToken(`${apiBase}/api/clients/me/branches/${editingBranchId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data?.message || "Não foi possível atualizar a filial.");
        }
      } else {
        const res = await fetchWithToken(`${apiBase}/api/clients/me/branches`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data?.message || "Não foi possível cadastrar a filial.");
        }
        const data = await res.json();
        if (typeof data?.id === "string" && data.id) {
          preferredId = data.id;
        }
      }

      await refreshBranchesAfterSave(preferredId);
      setBranchFormOpen(false);
      setEditingBranchId(null);
      setBranchForm(emptyBranchForm());
      setActionMessage(editingBranchId ? "Filial atualizada." : "Filial cadastrada.");
    } catch (error) {
      if (error instanceof Error && error.message) {
        setActionError(error.message);
      } else {
        setActionError(
          editingBranchId
            ? "Não foi possível atualizar a filial."
            : "Não foi possível cadastrar a filial."
        );
      }
    } finally {
      setBranchSubmitting(false);
    }
  };

  const applyBranchSelection = () => {
    if (!branchPickerDraftId) return;
    setSelectedBranchId(branchPickerDraftId);
    setBranchPickerOpen(false);
    const label = formatBranchLabel(branches.find((item) => item.id === branchPickerDraftId));
    setActionMessage(label ? `Filial ativa: ${label}` : "Filial selecionada.");
  };

  const selectedShipmentReports = useMemo(() => {
    if (!selectedShipment) return [];
    return normalizeShipmentIssueReports(
      selectedShipment as unknown as Record<string, unknown>
    );
  }, [selectedShipment]);

  const detailPhotoUrlByPath = useMemo(() => {
    const map = new Map<string, string>();
    detailMedia.photos.forEach((item) => {
      if (!item.path || !item.url) return;
      map.set(item.path, item.url);
    });
    return map;
  }, [detailMedia.photos]);

  const getDetailPhotoUrl = (path: string) => {
    if (!path) return "";
    if (path.startsWith("http")) return path;
    return detailPhotoUrlByPath.get(path) ?? "";
  };

  const tabs = ["Resumo", "Envios", "Filiais", "Perfil"];

  return (
    <div className="mesh-bg min-h-screen">
      <header className="mx-auto hidden w-full max-w-6xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 md:flex">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/imagens_megabox/logo.svg"
            alt="Grupo Megabox"
            width={48}
            height={48}
            className="h-12 w-12"
          />
          <div className="text-left">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
              Portal do Cliente
            </p>
            <p className="text-[11px] text-[#5f5668]">Acompanhamento por filial</p>
          </div>
        </Link>
        <div className="flex w-full flex-wrap items-center justify-end gap-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-[#5f5668] sm:w-auto">
          <button
            type="button"
            onClick={() => setBranchPickerOpen(true)}
            className="hidden rounded-full border border-[#730790]/20 bg-white/80 px-4 py-2 text-[#730790] shadow-lg shadow-[#2f173f]/10 transition hover:-translate-y-0.5 hover:border-[#730790] sm:inline-flex"
          >
            {selectedBranchLabel || "Selecionar filial"}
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

      <main className="mx-auto grid w-full max-w-6xl gap-8 px-4 pt-6 pb-20 sm:px-6 md:pt-0 md:grid-cols-[240px_1fr] md:pb-16">
        <aside className="hidden space-y-4 md:block">
          <div className="rounded-3xl border border-white/70 bg-white/90 p-5 shadow-lg shadow-[#2f173f]/10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
              Navegacao
            </p>
            <nav className="mt-4 flex flex-col gap-2 text-xs font-semibold uppercase tracking-wide text-[#5f5668]">
              {tabs.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setActiveTab(item)}
                  className={`rounded-2xl px-4 py-3 text-left transition ${
                    activeTab === item
                      ? "bg-[#730790] text-white shadow-lg shadow-[#730790]/30"
                      : "border border-[#730790]/15 bg-white/80 hover:border-[#730790]/50"
                  }`}
                >
                  {item}
                </button>
              ))}
            </nav>
          </div>
        </aside>

        <section className="space-y-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                {activeTab}
              </p>
              <h1 className="font-display text-3xl text-[#1d1824]">Painel do Cliente</h1>
              <p className="text-sm text-[#5a5263]">
                Filial ativa: {selectedBranchLabel || "Nenhuma filial selecionada"}.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setBranchPickerOpen(true)}
                className="rounded-full border border-[#730790]/25 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
              >
                Trocar filial
              </button>
              <button
                type="button"
                onClick={() => {
                  openCreateBranchForm();
                  setActiveTab("Filiais");
                }}
                className="rounded-full bg-[#730790] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-white"
              >
                Nova filial
              </button>
            </div>
          </div>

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

          {activeTab === "Resumo" && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Dashboard
                </p>
                <button
                  type="button"
                  onClick={() => toggleDashboard("client_resumo_dashboard")}
                  className="inline-flex items-center gap-2 rounded-full border border-[#730790]/25 bg-white/80 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                >
                  {isDashboardCollapsed("client_resumo_dashboard") ? "Mostrar" : "Recolher"}
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`h-4 w-4 transition ${
                      isDashboardCollapsed("client_resumo_dashboard") ? "" : "rotate-180"
                    }`}
                    aria-hidden="true"
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
              </div>

              {!isDashboardCollapsed("client_resumo_dashboard") ? (
                <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  {statusSummary.map((item) => (
                    <div
                      key={item.name}
                      className="rounded-3xl border-2 bg-white/90 p-5 shadow-lg shadow-[#2f173f]/10"
                      style={{
                        borderColor: item.color ?? "rgba(115,7,144,0.25)",
                      }}
                    >
                      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                        {item.name}
                      </p>
                      <p className="mt-3 text-2xl font-semibold text-[#1d1824]">
                        {loading || branchDataLoading ? "..." : item.count}
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
                <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                      Envios recentes
                    </h2>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleDashboard("client_resumo_recent")}
                        className="inline-flex items-center gap-2 rounded-full border border-[#730790]/20 bg-white/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                      >
                        {isDashboardCollapsed("client_resumo_recent") ? "Mostrar" : "Recolher"}
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className={`h-4 w-4 transition ${
                            isDashboardCollapsed("client_resumo_recent") ? "" : "rotate-180"
                          }`}
                          aria-hidden="true"
                        >
                          <path d="M6 9l6 6 6-6" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("Envios")}
                        className="text-xs font-semibold uppercase tracking-[0.2em] text-[#730790]"
                      >
                        Ver historico
                      </button>
                    </div>
                  </div>
                  {!isDashboardCollapsed("client_resumo_recent") ? (
                    <div className="mt-4 space-y-3 text-sm text-[#4f475b]">
                      {shipments.slice(0, 4).map((shipment) => (
                        <div
                          key={shipment.id}
                          className="rounded-2xl border-2 bg-white/80 p-4"
                          style={{
                            borderColor:
                              statusColorMap[normalizeStatusName(shipment.status)] ??
                              "rgba(115,7,144,0.15)",
                          }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="font-semibold text-[#2b2334]">
                                {shipment.code}
                              </p>
                              <p className="text-xs text-[#6b6275]">
                                {shipment.description ?? "-"}
                              </p>
                            </div>
                            <span
                              className="rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                              style={getStatusPillStyle(shipment.status ?? "")}
                            >
                              {shipment.status ?? "-"}
                            </span>
                          </div>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6b6275]">
                            <span>Entrega estimada: {shipment.eta ?? "-"}</span>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleConfirm(shipment.id)}
                                disabled={actionLoading === shipment.id}
                                className="rounded-full border border-[#730790]/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790] disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReport(shipment.id)}
                                disabled={actionLoading === shipment.id}
                                className="rounded-full border border-[#730790]/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790] disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                Reportar
                              </button>
                              <button
                                type="button"
                                onClick={() => openDetails(shipment)}
                                className="rounded-full border border-[#730790]/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                              >
                                Ver detalhes
                              </button>
                            </div>
                          </div>
                          {shipment.documents && shipment.documents.length > 0 ? (
                            <div className="mt-3 rounded-2xl border border-[#730790]/10 bg-white/80 p-3 text-xs text-[#5f5668]">
                              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                                Documentos anexos
                              </p>
                              <div className="mt-2 flex flex-col gap-2">
                                {shipment.documents.map((doc, idx) => (
                                  <button
                                    key={`${doc.path}-${idx}`}
                                    type="button"
                                    onClick={() => handleDocumentDownload(doc.path)}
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
                      ))}
                      {!loading && !branchDataLoading && shipments.length === 0 ? (
                        <p className="text-xs text-[#6b6275]">Nenhum envio encontrado.</p>
                      ) : null}
                    </div>
                  ) : (
                    <p className="mt-4 text-xs text-[#6b6275]">
                      Conteudo recolhido. Clique em &quot;Mostrar&quot; para ver os envios.
                    </p>
                  )}
                </div>

                <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                      Resumo de status
                    </h2>
                    <button
                      type="button"
                      onClick={() => toggleDashboard("client_resumo_status")}
                      className="inline-flex items-center gap-2 rounded-full border border-[#730790]/20 bg-white/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                    >
                      {isDashboardCollapsed("client_resumo_status") ? "Mostrar" : "Recolher"}
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className={`h-4 w-4 transition ${
                          isDashboardCollapsed("client_resumo_status") ? "" : "rotate-180"
                        }`}
                        aria-hidden="true"
                      >
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </button>
                  </div>
                  {!isDashboardCollapsed("client_resumo_status") ? (
                    <div className="mt-4 space-y-3 text-sm text-[#4f475b]">
                      {statusSummary.map((item) => (
                        <div
                          key={item.name}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 bg-white/80 px-4 py-3"
                          style={{
                            borderColor: item.color ?? "rgba(115,7,144,0.15)",
                          }}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                              {item.name}
                            </span>
                            {item.isInitial ? (
                              <span className="rounded-full border border-[#730790]/20 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                                Inicial
                              </span>
                            ) : null}
                            {item.isFinal ? (
                              <span className="rounded-full border border-[#2ecc71]/30 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#2ecc71]">
                                Final
                              </span>
                            ) : null}
                          </div>
                          <span className="text-sm font-semibold text-[#2b2334]">
                            {loading || branchDataLoading ? "..." : item.count}
                          </span>
                        </div>
                      ))}
                      {!loading && statusSummary.length === 0 ? (
                        <p className="text-xs text-[#6b6275]">
                          Nenhum status cadastrado pelo vendedor.
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <p className="mt-4 text-xs text-[#6b6275]">
                      Conteudo recolhido. Clique em &quot;Mostrar&quot; para ver os status.
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          {activeTab === "Envios" && (
            <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                  Envios cadastrados
                </h2>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs text-[#6b6275]">
                    Total: {loading || branchDataLoading ? "..." : filteredShipments.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleDashboard("client_envios_filters")}
                    className="inline-flex items-center gap-2 rounded-full border border-[#730790]/20 bg-white/80 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                  >
                    {isDashboardCollapsed("client_envios_filters") ? "Mostrar filtros" : "Recolher filtros"}
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={`h-4 w-4 transition ${
                        isDashboardCollapsed("client_envios_filters") ? "" : "rotate-180"
                      }`}
                      aria-hidden="true"
                    >
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </button>
                </div>
              </div>
              {!isDashboardCollapsed("client_envios_filters") ? (
                <div className="mt-4 grid gap-3 text-xs text-[#5f5668] md:grid-cols-4">
                  <label className="flex flex-col gap-2">
                    Status
                    <select
                      value={shipmentFilterStatus}
                      onChange={(event) => setShipmentFilterStatus(event.target.value)}
                      className="rounded-2xl border border-[#730790]/20 bg-white/90 px-3 py-2 text-sm text-[#2b2334]"
                    >
                      <option value="Todos">Todos</option>
                      {shipmentStatuses.map((status) => (
                        <option key={status.id} value={status.name}>
                          {status.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-2">
                    Data inicial
                    <input
                      type="date"
                      value={shipmentFilterFrom}
                      onChange={(event) => setShipmentFilterFrom(event.target.value)}
                      className="rounded-2xl border border-[#730790]/20 bg-white/90 px-3 py-2 text-sm text-[#2b2334]"
                    />
                  </label>
                  <label className="flex flex-col gap-2">
                    Data final
                    <input
                      type="date"
                      value={shipmentFilterTo}
                      onChange={(event) => setShipmentFilterTo(event.target.value)}
                      className="rounded-2xl border border-[#730790]/20 bg-white/90 px-3 py-2 text-sm text-[#2b2334]"
                    />
                  </label>
                  <label className="flex flex-col gap-2">
                    Buscar
                    <input
                      type="text"
                      value={shipmentFilterQuery}
                      onChange={(event) => setShipmentFilterQuery(event.target.value)}
                      placeholder="Codigo ou descricao"
                      className="rounded-2xl border border-[#730790]/20 bg-white/90 px-3 py-2 text-sm text-[#2b2334]"
                    />
                  </label>
                </div>
              ) : null}
              <div className="mt-4 space-y-3 text-sm text-[#4f475b]">
                {filteredShipments.map((shipment) => (
                  <div
                    key={shipment.id}
                    className="rounded-2xl border-2 bg-white/80 p-4"
                    style={{
                      borderColor:
                        statusColorMap[normalizeStatusName(shipment.status)] ??
                        "rgba(115,7,144,0.15)",
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#2b2334]">{shipment.code}</p>
                        <p className="text-xs text-[#6b6275]">{shipment.description ?? "-"}</p>
                      </div>
                      <span
                        className="rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                        style={getStatusPillStyle(shipment.status ?? "")}
                      >
                        {shipment.status ?? "-"}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6b6275]">
                      <span>Entrega estimada: {shipment.eta ?? "-"}</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleConfirm(shipment.id)}
                          disabled={actionLoading === shipment.id}
                          className="rounded-full border border-[#730790]/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReport(shipment.id)}
                          disabled={actionLoading === shipment.id}
                          className="rounded-full border border-[#730790]/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Reportar
                        </button>
                        <button
                          type="button"
                          onClick={() => openDetails(shipment)}
                          className="rounded-full border border-[#730790]/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                        >
                          Ver detalhes
                        </button>
                      </div>
                    </div>
                    {shipment.documents && shipment.documents.length > 0 ? (
                      <div className="mt-3 rounded-2xl border border-[#730790]/10 bg-white/80 p-3 text-xs text-[#5f5668]">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                          Documentos anexos
                        </p>
                        <div className="mt-2 flex flex-col gap-2">
                          {shipment.documents.map((doc, idx) => (
                            <button
                              key={`${doc.path}-${idx}`}
                              type="button"
                              onClick={() => handleDocumentDownload(doc.path)}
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
                ))}
                {!loading && !branchDataLoading && filteredShipments.length === 0 ? (
                  <p className="text-xs text-[#6b6275]">Nenhum envio encontrado.</p>
                ) : null}
              </div>
            </div>
          )}
          {activeTab === "Filiais" && (
            <div className="space-y-6">
              {branchFormOpen ? (
                <form
                  onSubmit={saveBranch}
                  className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                        {editingBranchId ? "Editar filial" : "Nova filial"}
                      </p>
                      <p className="mt-2 text-xs text-[#6b6275]">
                        Nome da filial, CNPJ e cidade são obrigatórios.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBranchFormOpen(false);
                        setEditingBranchId(null);
                      }}
                      className="rounded-full border border-[#730790]/25 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                    >
                      Fechar
                    </button>
                  </div>

                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <label className="text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                      Nome da filial
                      <input
                        value={branchForm.branchName}
                        onChange={(event) =>
                          setBranchForm((prev) => ({ ...prev, branchName: event.target.value }))
                        }
                        className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                        required
                      />
                    </label>
                    <label className="text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                      CNPJ
                      <input
                        value={branchForm.cnpj}
                        onChange={(event) =>
                          setBranchForm((prev) => ({ ...prev, cnpj: event.target.value }))
                        }
                        className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                        required
                      />
                    </label>
                    <label className="text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                      Cidade
                      <input
                        value={branchForm.city}
                        onChange={(event) =>
                          setBranchForm((prev) => ({ ...prev, city: event.target.value }))
                        }
                        className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                        required
                      />
                    </label>
                    <label className="text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                      Endereço
                      <input
                        value={branchForm.endereco}
                        onChange={(event) =>
                          setBranchForm((prev) => ({ ...prev, endereco: event.target.value }))
                        }
                        className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                      />
                    </label>
                    <label className="text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                      Razão social
                      <input
                        value={branchForm.razaoSocial}
                        onChange={(event) =>
                          setBranchForm((prev) => ({ ...prev, razaoSocial: event.target.value }))
                        }
                        className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                      />
                    </label>
                    <label className="text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                      Responsável
                      <input
                        value={branchForm.responsavel}
                        onChange={(event) =>
                          setBranchForm((prev) => ({ ...prev, responsavel: event.target.value }))
                        }
                        className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                      />
                    </label>
                    <label className="text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668] md:col-span-2">
                      Telefone
                      <input
                        value={branchForm.telefone}
                        onChange={(event) =>
                          setBranchForm((prev) => ({ ...prev, telefone: event.target.value }))
                        }
                        className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                      />
                    </label>
                  </div>

                  <div className="mt-5 flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setBranchFormOpen(false);
                        setEditingBranchId(null);
                      }}
                      className="rounded-full border border-[#730790]/25 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={branchSubmitting}
                      className="rounded-full bg-[#730790] px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-white disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {branchSubmitting ? "Salvando..." : "Salvar filial"}
                    </button>
                  </div>
                </form>
              ) : null}

              <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-lg shadow-[#2f173f]/10">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                    Filiais cadastradas
                  </p>
                  <button
                    type="button"
                    onClick={openCreateBranchForm}
                    className="rounded-full bg-[#730790] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-white"
                  >
                    Adicionar filial
                  </button>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  {branches.map((branch) => {
                    const active = branch.id === selectedBranchId;
                    return (
                      <div
                        key={branch.id}
                        className={`rounded-2xl border bg-white/80 p-4 text-sm ${
                          active ? "border-[#730790]/60" : "border-[#730790]/15"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-[#2b2334]">
                              {formatBranchLabel(branch)}
                            </p>
                            <p className="mt-1 text-xs text-[#6b6275]">CNPJ: {branch.cnpj || "-"}</p>
                            <p className="text-xs text-[#6b6275]">Cidade: {branch.city || "-"}</p>
                            <p className="text-xs text-[#6b6275]">Status: {branch.status || "-"}</p>
                          </div>
                          {active ? (
                            <span className="rounded-full border border-[#730790]/25 bg-[#730790]/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                              Ativa
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-4 flex flex-wrap gap-2 text-[10px] font-semibold uppercase tracking-[0.2em]">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedBranchId(branch.id);
                              setBranchPickerDraftId(branch.id);
                            }}
                            className="rounded-full border border-[#730790]/20 px-3 py-1 text-[#730790]"
                          >
                            Usar filial
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditBranchForm(branch)}
                            className="rounded-full border border-[#730790]/20 px-3 py-1 text-[#730790]"
                          >
                            Editar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {!branches.length ? (
                  <p className="mt-4 text-xs text-[#6b6275]">Nenhuma filial cadastrada.</p>
                ) : null}
              </div>
            </div>
          )}

          {activeTab === "Perfil" && (
            <div className="rounded-3xl border border-white/70 bg-white/90 p-6 text-xs text-[#5f5668] shadow-lg shadow-[#2f173f]/10">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                Dados da filial ativa
              </p>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {[
                  { label: "Filial", value: clientProfile.branchName || selectedBranch?.branchName },
                  { label: "Razão social", value: clientProfile.razaoSocial },
                  { label: "CNPJ", value: clientProfile.cnpj },
                  { label: "Responsável", value: clientProfile.responsavel },
                  { label: "E-mail", value: clientProfile.email },
                  { label: "Telefone", value: clientProfile.telefone },
                  { label: "Cidade", value: clientProfile.city || selectedBranch?.city },
                  { label: "Endereço", value: clientProfile.endereco },
                  { label: "Status", value: clientProfile.status },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-[#730790]/10 bg-white/80 px-4 py-3"
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                      {item.label}
                    </p>
                    <p className="mt-1 text-sm text-[#2b2334]">
                      {loading || branchDataLoading ? "..." : item.value || "-"}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => signOutUser()}
                  className="rounded-full bg-[#730790] px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.25em] text-white shadow-lg shadow-[#730790]/30 transition hover:-translate-y-0.5 hover:bg-[#5c0576]"
                >
                  Sair
                </button>
              </div>
            </div>
          )}
        </section>
      </main>

      <button
        type="button"
        onClick={() => setMobileMenuOpen(true)}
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
                  {selectedBranchLabel || user?.email || "Cliente"}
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
                {tabs.map((item) => {
                  const isActive = activeTab === item;
                  const icon =
                    item === "Envios" ? (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-5 w-5"
                        aria-hidden="true"
                      >
                        <path d="M3 7h11v10H3V7Z" />
                        <path d="M14 11h4l3 3v3h-7v-6Z" />
                        <path d="M7 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" />
                        <path d="M17 17a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" />
                      </svg>
                    ) : item === "Perfil" ? (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-5 w-5"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="8" r="4" />
                        <path d="M20 21a8 8 0 0 0-16 0" />
                      </svg>
                    ) : (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-5 w-5"
                        aria-hidden="true"
                      >
                        <path d="M4 18V6" />
                        <path d="M4 18h16" />
                        <path d="M8 14v-4" />
                        <path d="M12 16V8" />
                        <path d="M16 16v-6" />
                      </svg>
                    );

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
                      className={`flex flex-col items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-center transition ${
                        isActive
                          ? "border-[#730790]/40 bg-[#730790] text-white shadow-lg shadow-[#730790]/30"
                          : "border-[#730790]/15 bg-white/80 hover:border-[#730790]/50"
                      }`}
                    >
                      {icon}
                      <span className="leading-tight">{item}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 grid gap-3">
              <button
                type="button"
                onClick={() => {
                  setBranchPickerOpen(true);
                  setMobileMenuOpen(false);
                }}
                className="h-12 rounded-2xl border border-[#730790]/25 bg-white px-5 text-[10px] font-semibold uppercase tracking-[0.25em] text-[#730790]"
              >
                Trocar filial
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

      {selectedShipment ? (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-4xl max-h-[92svh] overflow-auto rounded-3xl border border-white/70 bg-white/95 p-5 shadow-2xl shadow-black/20 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Envio
                </p>
                <h2 className="text-2xl font-semibold text-[#1d1824]">
                  {selectedShipment.code}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedShipment(null)}
                className="rounded-full border border-[#730790]/25 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
              >
                Fechar
              </button>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-[#730790]/10 bg-white/80 p-4 text-sm text-[#4f475b]">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                  Status
                </p>
                <p className="mt-2 text-base font-semibold text-[#2b2334]">
                  {selectedShipment.status ?? "-"}
                </p>
                <p className="mt-3 text-xs text-[#6b6275]">
                  Entrega estimada: {selectedShipment.eta ?? "-"}
                </p>
                <p className="mt-3 text-xs text-[#6b6275]">
                  {selectedShipment.description ?? "-"}
                </p>
              </div>
              <div className="rounded-2xl border border-[#730790]/10 bg-white/80 p-4 text-sm text-[#4f475b]">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                  Documentos
                </p>
                {detailLoading ? (
                  <p className="mt-3 text-xs text-[#6b6275]">Carregando...</p>
                ) : detailMedia.docs.length ? (
                  <div className="mt-3 flex flex-col gap-2">
                    {detailMedia.docs.map((doc, idx) => (
                      <button
                        key={`${doc.path}-${idx}`}
                        type="button"
                        onClick={() => handleDocumentDownload(doc.path)}
                        className="flex items-center justify-between rounded-full border border-[#730790]/20 px-3 py-1 text-[11px] font-semibold text-[#730790]"
                      >
                        <span>{doc.name}</span>
                        <span>Download</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-[#6b6275]">Nenhum documento.</p>
                )}
              </div>
            </div>
            <div className="mt-4 rounded-2xl border border-[#730790]/10 bg-white/80 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                  Reportações de problema
                </p>
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]">
                  {selectedShipmentReports.length} registro(s)
                </span>
              </div>
              {selectedShipmentReports.length ? (
                <div className="mt-3 space-y-3">
                  {selectedShipmentReports.map((report) => (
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
                          {formatIssueDateTime(report.createdAt)}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-[#2b2334]">
                        {report.description || "Problema reportado"}
                      </p>
                      {report.resolutionNote ? (
                        <p className="mt-2 text-[11px] text-[#217a46]">
                          Resolução: {report.resolutionNote}
                        </p>
                      ) : null}
                      {(report.photos?.length ?? 0) > 0 ? (
                        <div className="mt-3 grid gap-2 sm:grid-cols-3">
                          {(report.photos ?? []).map((path, index) => {
                            const src = getDetailPhotoUrl(path);
                            return (
                              <button
                                key={`${report.id}-photo-${path}-${index}`}
                                type="button"
                                onClick={() => {
                                  if (!src) return;
                                  setLightboxUrl(src);
                                }}
                                className="relative h-24 overflow-hidden rounded-xl border border-[#730790]/15 bg-[#f4f0f8]"
                              >
                                {src ? (
                                  <Image
                                    src={src}
                                    alt="Foto da reportação"
                                    fill
                                    className="object-cover"
                                  />
                                ) : (
                                  <div className="h-full w-full animate-pulse bg-[#730790]/10" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ) : null}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleReport(selectedShipment.id, report)}
                          disabled={actionLoading === selectedShipment.id}
                          className="rounded-full border border-[#730790]/25 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790] disabled:opacity-60"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteReport(selectedShipment.id, report.id)}
                          disabled={actionLoading === selectedShipment.id}
                          className="rounded-full border border-[#d63031]/30 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#d63031] disabled:opacity-60"
                        >
                          Excluir
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs text-[#6b6275]">
                  Nenhuma reportação registrada para este envio.
                </p>
              )}
            </div>

            <div className="mt-4 rounded-2xl border border-[#730790]/10 bg-white/80 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#6b6275]">
                Fotos do envio e reportações
              </p>
              {detailLoading ? (
                <p className="mt-3 text-xs text-[#6b6275]">Carregando...</p>
              ) : detailMedia.photos.length ? (
                <div className="mt-3 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                  {detailMedia.photos.map((photo) => (
                    <button
                      key={photo.path}
                      type="button"
                      onClick={() => setLightboxUrl(photo.url)}
                      className="relative h-40 overflow-hidden rounded-2xl border border-[#730790]/15"
                    >
                      <Image
                        src={photo.url}
                        alt="Foto do envio"
                        fill
                        className="object-cover"
                      />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs text-[#6b6275]">Nenhuma foto anexada.</p>
              )}
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => handleConfirm(selectedShipment.id)}
                disabled={actionLoading === selectedShipment.id}
                className="rounded-full bg-[#730790] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-white disabled:opacity-60"
              >
                Confirmar entrega
              </button>
              <button
                type="button"
                onClick={() => handleReport(selectedShipment.id)}
                disabled={actionLoading === selectedShipment.id}
                className="rounded-full border border-[#730790]/25 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
              >
                Reportar problema
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {reportShipmentId ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-xl max-h-[92svh] overflow-auto rounded-3xl border border-white/70 bg-white/95 p-5 shadow-2xl shadow-black/20 sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-[0.2em] text-[#730790]">
                {reportEditingId ? "Editar reportação" : "Reportar problema"}
              </h3>
              <button
                type="button"
                onClick={closeReportModal}
                className="rounded-full border border-[#d9d2e3] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6b6275]"
              >
                Fechar
              </button>
            </div>
            <div className="mt-4 space-y-4 text-sm text-[#4f475b]">
              <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                Descrição do problema
                <textarea
                  value={reportDescription}
                  onChange={(event) => setReportDescription(event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-3 text-sm text-[#2b2334]"
                  rows={4}
                  placeholder="Descreva o que aconteceu..."
                />
              </label>
              {reportExistingPhotos.length ? (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                    Fotos já anexadas
                  </p>
                  <div className="flex flex-wrap gap-2 text-[11px] text-[#6b6275]">
                    {reportExistingPhotos.map((path, index) => (
                      <button
                        key={`${path}-${index}`}
                        type="button"
                        onClick={() =>
                          setReportExistingPhotos((prev) => prev.filter((_, itemIndex) => itemIndex !== index))
                        }
                        className="rounded-full border border-[#730790]/20 bg-white/80 px-3 py-1 text-left"
                      >
                        Remover foto {index + 1}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              <label className="block text-xs font-semibold uppercase tracking-[0.2em] text-[#5f5668]">
                Novas fotos (até 3)
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  multiple
                  onChange={(event) => {
                    const files = Array.from(event.target.files ?? []).slice(0, 3);
                    setReportFiles(files);
                  }}
                  className="mt-2 w-full rounded-2xl border border-[#730790]/20 bg-white/90 px-4 py-2 text-sm text-[#2b2334]"
                />
              </label>
              {reportFiles.length ? (
                <div className="flex flex-wrap gap-2 text-[11px] text-[#6b6275]">
                  {reportFiles.map((file) => (
                    <span
                      key={`${file.name}-${file.size}`}
                      className="rounded-full border border-[#730790]/20 bg-white/80 px-3 py-1"
                    >
                      {file.name}
                    </span>
                  ))}
                </div>
              ) : null}
              <button
                type="button"
                onClick={handleReportSubmit}
                disabled={actionLoading === reportShipmentId}
                className="w-full rounded-full bg-[#d63031] px-4 py-3 text-[10px] font-semibold uppercase tracking-[0.25em] text-white disabled:cursor-not-allowed disabled:opacity-70"
              >
                {actionLoading === reportShipmentId
                  ? "Enviando..."
                  : reportEditingId
                    ? "Salvar reportação"
                    : "Enviar problema"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {branchPickerOpen ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl max-h-[92svh] overflow-auto rounded-3xl border border-white/70 bg-white/95 p-5 shadow-2xl shadow-black/20 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#730790]">
                  Seleção de filial
                </p>
                <p className="mt-1 text-xs text-[#6b6275]">
                  Escolha a filial para visualizar envios e dados do painel.
                </p>
              </div>
              {selectedBranchId ? (
                <button
                  type="button"
                  onClick={() => setBranchPickerOpen(false)}
                  className="rounded-full border border-[#730790]/25 px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#730790]"
                >
                  Fechar
                </button>
              ) : null}
            </div>

            <div className="mt-4 grid gap-3">
              {branches.map((branch) => {
                const checked = branchPickerDraftId === branch.id;
                return (
                  <label
                    key={branch.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 ${
                      checked ? "border-[#730790]/50 bg-[#730790]/5" : "border-[#730790]/15 bg-white/80"
                    }`}
                  >
                    <input
                      type="radio"
                      name="branch-selector"
                      value={branch.id}
                      checked={checked}
                      onChange={(event) => setBranchPickerDraftId(event.target.value)}
                      className="mt-0.5 accent-[#730790]"
                    />
                    <span>
                      <p className="text-sm font-semibold text-[#2b2334]">{formatBranchLabel(branch)}</p>
                      <p className="text-xs text-[#6b6275]">CNPJ: {branch.cnpj || "-"}</p>
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={applyBranchSelection}
                disabled={!branchPickerDraftId}
                className="rounded-full bg-[#730790] px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-white disabled:cursor-not-allowed disabled:opacity-70"
              >
                Entrar na filial
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {lightboxUrl ? (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            className="absolute right-6 top-6 rounded-full border border-white/40 bg-black/40 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-white"
          >
            Fechar
          </button>
          <div
            className="relative max-h-[85vh] max-w-4xl overflow-hidden rounded-3xl border border-white/30 bg-black/40 p-2"
            onClick={(event) => event.stopPropagation()}
          >
            <Image
              src={lightboxUrl}
              alt="Foto do envio"
              width={1200}
              height={800}
              className="h-full w-full object-contain"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
