import { serviceConfig } from "../services/config";
import { getFirebaseIdToken } from "../services/firebase";

export type UserRole = "student" | "admin";

export interface BackendUser {
  id: string;
  firebase_uid: string;
  email: string | null;
  display_name: string | null;
  role: UserRole;
}

export interface TopicItem {
  id: string;
  title: string;
  description?: string | null;
  order_index?: number;
}

export interface ChapterItem {
  id: string;
  title: string;
  description?: string | null;
  order_index?: number;
  topics?: TopicItem[];
}

export interface SubjectItem {
  id: string;
  name: string;
  description?: string | null;
  chapters?: ChapterItem[];
}

export interface SyllabusItem {
  id: string;
  title: string;
  description?: string | null;
  board?: string | null;
  grade?: string | null;
  is_published?: boolean;
  subjects?: SubjectItem[];
  created_at?: string;
  updated_at?: string;
}

export interface SyllabusPayload {
  title: string;
  description?: string;
  board?: string;
  grade?: string;
  is_published?: boolean;
}

export type IngestionStatus =
  | "pending"
  | "queued"
  | "processing"
  | "completed"
  | "ready"
  | "failed"
  | string;

export interface DocumentItem {
  id: string;
  title?: string | null;
  filename: string;
  file_size_bytes?: number | null;
  ingestion_status?: IngestionStatus;
  status?: IngestionStatus;
  syllabus_id?: string | null;
  page_count?: number | null;
  created_at?: string;
}

export interface DocumentPageItem {
  id?: string;
  page_number: number;
  content?: string | null;
  text?: string | null;
  cleaned_text?: string | null;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code = "api_error", details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function isApiConfigured(): boolean {
  return Boolean(serviceConfig.apiBaseUrl);
}

function resolveUrl(path: string): string {
  const base = serviceConfig.apiBaseUrl;
  if (!base) {
    throw new ApiError(
      0,
      "Backend API URL (VITE_API_BASE_URL) is not configured yet.",
      "api_not_configured",
    );
  }
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}

async function parseResponseBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") || "";
  if (response.status === 204) return null;
  if (contentType.includes("application/json")) {
    return response.json().catch(() => null);
  }
  const text = await response.text().catch(() => "");
  return text || null;
}

function extractErrorMessage(body: unknown, fallback: string): string {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    if (typeof record.detail === "string") return record.detail;
    if (typeof record.message === "string") return record.message;
  }
  if (typeof body === "string" && body.trim()) return body.trim();
  return fallback;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const url = resolveUrl(path);
  const headers = new Headers(options.headers);
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;

  if (!isFormData && options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const token = await getFirebaseIdToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      0,
      "Network error: unable to reach the backend server.",
      "network_error",
    );
  }

  const body = await parseResponseBody(response);

  if (!response.ok) {
    if (response.status === 401) {
      throw new ApiError(
        401,
        extractErrorMessage(body, "Session expired or unauthorized. Please sign in again."),
        "unauthorized",
        body,
      );
    }
    if (response.status === 403) {
      throw new ApiError(
        403,
        extractErrorMessage(body, "You do not have permission to perform this action."),
        "forbidden",
        body,
      );
    }
    throw new ApiError(
      response.status,
      extractErrorMessage(body, `Request failed with status ${response.status}.`),
      "http_error",
      body,
    );
  }

  return body as T;
}

export const apiClient = {
  syncAuth: () => apiRequest<BackendUser>("/auth/sync", { method: "POST" }),
  getMe: () => apiRequest<BackendUser>("/auth/me", { method: "GET" }),

  listSyllabi: (publishedOnly = false) =>
    apiRequest<SyllabusItem[]>(
      publishedOnly ? "/syllabi?published=true" : "/syllabi",
      { method: "GET" },
    ),
  getSyllabus: (id: string) =>
    apiRequest<SyllabusItem>(`/syllabi/${encodeURIComponent(id)}`, {
      method: "GET",
    }),
  createSyllabus: (payload: SyllabusPayload) =>
    apiRequest<SyllabusItem>("/syllabi", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateSyllabus: (id: string, payload: Partial<SyllabusPayload>) =>
    apiRequest<SyllabusItem>(`/syllabi/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteSyllabus: (id: string) =>
    apiRequest<void>(`/syllabi/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  listDocuments: () => apiRequest<DocumentItem[]>("/documents", { method: "GET" }),
  uploadDocument: (file: File, title?: string, syllabusId?: string) => {
    const formData = new FormData();
    formData.append("file", file);
    if (title?.trim()) formData.append("title", title.trim());
    if (syllabusId?.trim()) formData.append("syllabus_id", syllabusId.trim());
    return apiRequest<DocumentItem>("/documents/upload", {
      method: "POST",
      body: formData,
    });
  },
  deleteDocument: (id: string) =>
    apiRequest<void>(`/documents/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  getDocumentPages: (id: string) =>
    apiRequest<DocumentPageItem[]>(
      `/documents/${encodeURIComponent(id)}/pages`,
      { method: "GET" },
    ),
};
