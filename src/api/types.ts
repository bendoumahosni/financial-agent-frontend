// Types côté front. Les formes des listes (conversations, mémoires, e-mails,
// tâches) ne figurent pas dans le document de passation : champs facultatifs
// et normalisation dans client.ts, à resserrer avec les modèles Pydantic réels.

export interface Conversation {
  id: string;
  title?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatResponse {
  conversation_id: string;
  response: string;
  warnings: string[];
}

export interface Memory {
  key: string;
  value: unknown;
}

export interface EmailAddress {
  id: string;
  email: string;
  confirmed: boolean;
}

export interface Schedule {
  id: string;
  prompt: string;
  email_id: string;
  run_at_time: string;
  timezone: string;
  enabled?: boolean;
}

export interface ScheduleCreate {
  prompt: string;
  email_id: string;
  run_at_time: string;
  timezone: string;
}
