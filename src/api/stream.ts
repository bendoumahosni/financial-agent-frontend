import { getToken } from "../auth/keycloak";
import { API_URL, errorFromResponse } from "./client";

export interface DoneInfo {
  conversation_id?: string;
  warnings: string[];
}

export interface StreamHandlers {
  onToken: (text: string) => void;
  onTool: (name: string) => void;
  onToolDone: (name: string) => void;
  onDone: (info: DoneInfo) => void;
}

// Les charges utiles `data:` sont du JSON dont la forme exacte n'est pas
// documentée : extraction tolérante.
function parse(data: string): unknown {
  try {
    return JSON.parse(data);
  } catch {
    return data;
  }
}

function pick(payload: unknown, keys: string[]): string {
  if (typeof payload === "string") return payload;
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    for (const k of keys) if (typeof obj[k] === "string") return obj[k] as string;
  }
  return "";
}

function dispatch(event: string, raw: string, h: StreamHandlers) {
  const payload = parse(raw);
  switch (event) {
    case "token":
      h.onToken(pick(payload, ["content", "text", "token", "delta"]));
      break;
    case "tool":
      h.onTool(pick(payload, ["name", "tool"]));
      break;
    case "tool_done":
      h.onToolDone(pick(payload, ["name", "tool"]));
      break;
    case "done": {
      const obj = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
      h.onDone({
        conversation_id: typeof obj.conversation_id === "string" ? obj.conversation_id : undefined,
        warnings: Array.isArray(obj.warnings) ? obj.warnings.map(String) : [],
      });
      break;
    }
  }
}

// EventSource ne permet ni POST ni en-tête Authorization : fetch + ReadableStream.
export async function streamChat(
  message: string,
  conversationId: string | undefined,
  handlers: StreamHandlers,
  signal: AbortSignal,
): Promise<void> {
  const token = await getToken();
  const res = await fetch(`${API_URL}/chat/stream`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({ message, conversation_id: conversationId }),
    signal,
  });
  if (!res.ok) throw await errorFromResponse(res);
  if (!res.body) throw new Error("Réponse sans corps");

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value.replace(/\r\n/g, "\n");

    // Un événement se termine par une ligne vide.
    let sep: number;
    while ((sep = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, sep);
      buffer = buffer.slice(sep + 2);

      let event = "message";
      const dataLines: string[] = [];
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) dataLines.push(line.slice(5).trimStart());
      }
      if (dataLines.length) dispatch(event, dataLines.join("\n"), handlers);
    }
  }
}
