import { getToken } from "../auth/keycloak";
import type {
  ChatMessage,
  ChatResponse,
  Conversation,
  EmailAddress,
  Memory,
  Schedule,
  ScheduleCreate,
} from "./types";

// Vide en production (même origine via Caddy, préfixe /api), http://localhost:8000 en dev.
export const API_URL = import.meta.env.VITE_API_URL ?? "";

export class ApiError extends Error {
  status: number;
  retryAfter: number | null;

  constructor(status: number, message: string, retryAfter: number | null = null) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

// Transforme une réponse HTTP en erreur lisible (utilisé aussi par le streaming).
export async function errorFromResponse(res: Response): Promise<ApiError> {
  let detail = res.statusText;
  try {
    const body = await res.json();
    if (typeof body?.detail === "string") detail = body.detail;
    else if (body?.detail) detail = JSON.stringify(body.detail);
  } catch {
    // corps non JSON : on garde statusText
  }
  const retry = Number(res.headers.get("Retry-After"));
  return new ApiError(res.status, detail, Number.isFinite(retry) && retry > 0 ? retry : null);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  if (init.body) headers.set("Content-Type", "application/json");

  const res = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (!res.ok) throw await errorFromResponse(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

// Accepte un tableau nu ou un objet { items: [...] } / { <clé>: [...] }.
function asList(data: unknown, key: string): Record<string, unknown>[] {
  if (Array.isArray(data)) return data as Record<string, unknown>[];
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    for (const k of [key, "items", "data", "results"]) {
      if (Array.isArray(obj[k])) return obj[k] as Record<string, unknown>[];
    }
  }
  return [];
}

export function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        typeof part === "string" ? part : ((part as { text?: string })?.text ?? ""),
      )
      .join("");
  }
  return content == null ? "" : JSON.stringify(content);
}

// --- Conversations -------------------------------------------------------

export function sendChat(message: string, conversationId?: string): Promise<ChatResponse> {
  return request<ChatResponse>("/chat", {
    method: "POST",
    body: JSON.stringify({ message, conversation_id: conversationId }),
  });
}

export async function listConversations(): Promise<Conversation[]> {
  const data = await request<unknown>("/conversations");
  return asList(data, "conversations").map((c) => ({
    id: String(c.id ?? c.conversation_id),
    title: (c.title as string | null | undefined) ?? null,
    created_at: c.created_at as string | undefined,
    updated_at: c.updated_at as string | undefined,
  }));
}

export function getConversation(id: string): Promise<Conversation> {
  return request<Conversation>(`/conversations/${id}`);
}

export async function listMessages(id: string): Promise<ChatMessage[]> {
  const data = await request<unknown>(`/conversations/${id}/messages`);
  const out: ChatMessage[] = [];
  for (const m of asList(data, "messages")) {
    const role = String(m.role ?? m.type ?? "").toLowerCase();
    const content = textOf(m.content);
    if (!content) continue; // ignore les messages sans texte (appels d'outils)
    if (role === "user" || role === "human") out.push({ role: "user", content });
    else if (role === "assistant" || role === "ai") out.push({ role: "assistant", content });
  }
  return out;
}

export function deleteConversation(id: string): Promise<void> {
  return request<void>(`/conversations/${id}`, { method: "DELETE" });
}

// --- Mémoire longue ------------------------------------------------------

export async function listMemories(): Promise<Memory[]> {
  const data = await request<unknown>("/memories");
  return asList(data, "memories").map((m) => ({ key: String(m.key), value: m.value ?? m }));
}

export function deleteMemory(key: string): Promise<void> {
  return request<void>(`/memories/${encodeURIComponent(key)}`, { method: "DELETE" });
}

export function deleteAllMemories(): Promise<void> {
  return request<void>("/memories", { method: "DELETE" });
}

// --- Adresses e-mail -----------------------------------------------------

export function addEmail(email: string): Promise<unknown> {
  return request<unknown>("/emails", {
    method: "POST",
    body: JSON.stringify({ address: email }),
  });
}

export async function listEmails(): Promise<EmailAddress[]> {
  const data = await request<unknown>("/emails");
  return asList(data, "emails").map((e) => ({
    id: String(e.id),
    email: String(e.address),
    confirmed: e.verified_at != null,
  }));
}

export function deleteEmail(id: string): Promise<void> {
  return request<void>(`/emails/${id}`, { method: "DELETE" });
}

// --- Tâches planifiées ---------------------------------------------------

export async function listSchedules(): Promise<Schedule[]> {
  const data = await request<unknown>("/schedules");
  return asList(data, "schedules") as unknown as Schedule[];
}

export function createSchedule(body: ScheduleCreate): Promise<unknown> {
  return request<unknown>("/schedules", { method: "POST", body: JSON.stringify(body) });
}

export function enableSchedule(id: string): Promise<unknown> {
  return request<unknown>(`/schedules/${id}/enable`, { method: "POST" });
}

export function deleteSchedule(id: string): Promise<void> {
  return request<void>(`/schedules/${id}`, { method: "DELETE" });
}

// --- Santé (publique) ----------------------------------------------------

export async function checkReady(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/readyz`);
    return res.ok;
  } catch {
    return false;
  }
}
