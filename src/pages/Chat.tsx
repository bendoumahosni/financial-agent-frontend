import { useEffect, useRef, useState } from "react";
import {
  deleteConversation,
  listConversations,
  listMessages,
  sendChat,
} from "../api/client";
import { streamChat } from "../api/stream";
import type { Conversation } from "../api/types";
import { errorMessage, useLoad } from "../hooks";

interface Line {
  role: "user" | "assistant";
  content: string;
  tools?: string[];
  warnings?: string[];
}

function latest(list: Conversation[]): Conversation | undefined {
  const date = (c: Conversation) => c.updated_at ?? c.created_at ?? "";
  return [...list].sort((a, b) => date(b).localeCompare(date(a)))[0];
}

export default function Chat() {
  const conversations = useLoad(listConversations, [] as Conversation[]);
  const [current, setCurrent] = useState<string | undefined>();
  const [lines, setLines] = useState<Line[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [useStream, setUseStream] = useState(true);
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lines]);

  async function open(id: string) {
    setError("");
    setCurrent(id);
    try {
      const msgs = await listMessages(id);
      setLines(msgs.map((m) => ({ role: m.role, content: m.content })));
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  function newConversation() {
    abortRef.current?.abort();
    setCurrent(undefined);
    setLines([]);
    setError("");
  }

  async function remove(id: string) {
    if (!window.confirm("Supprimer cette conversation et son historique ?")) return;
    try {
      await deleteConversation(id);
      if (id === current) newConversation();
      await conversations.reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  // Modifie la dernière ligne (la réponse de l'assistant en cours de streaming).
  function patchLast(fn: (l: Line) => Line) {
    setLines((prev) => [...prev.slice(0, -1), fn(prev[prev.length - 1])]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const message = input.trim();
    if (!message || busy) return;

    setInput("");
    setError("");
    setBusy(true);
    setLines((prev) => [
      ...prev,
      { role: "user", content: message },
      { role: "assistant", content: "", tools: [], warnings: [] },
    ]);

    let finalId = current;
    try {
      if (useStream) {
        const controller = new AbortController();
        abortRef.current = controller;
        await streamChat(
          message,
          current,
          {
            onToken: (t) => patchLast((l) => ({ ...l, content: l.content + t })),
            onTool: (name) => patchLast((l) => ({ ...l, tools: [...(l.tools ?? []), name] })),
            onToolDone: () => undefined,
            onDone: (info) => {
              finalId = info.conversation_id ?? finalId;
              if (info.warnings.length) patchLast((l) => ({ ...l, warnings: info.warnings }));
            },
          },
          controller.signal,
        );
      } else {
        const res = await sendChat(message, current);
        finalId = res.conversation_id;
        patchLast((l) => ({ ...l, content: res.response, warnings: res.warnings }));
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setError(errorMessage(err));
        // Retire la bulle vide si rien n'a été reçu.
        setLines((prev) =>
          prev[prev.length - 1]?.content === "" ? prev.slice(0, -1) : prev,
        );
      }
    } finally {
      abortRef.current = null;
      setBusy(false);
    }

    // Rafraîchit la liste ; si l'API n'a pas donné l'identifiant, on prend la plus récente.
    try {
      const list = await listConversations();
      conversations.reload();
      if (!current) setCurrent(finalId ?? latest(list)?.id);
    } catch {
      // la liste sera rechargée à la prochaine action
    }
  }

  return (
    <div className="chat">
      <aside className="sidebar">
        <button className="primary" onClick={newConversation}>+ Nouvelle conversation</button>
        {conversations.loading && <p className="muted">Chargement…</p>}
        {conversations.error && <p className="error">{conversations.error}</p>}
        <ul>
          {conversations.data.map((c) => (
            <li key={c.id} className={c.id === current ? "active" : ""}>
              <button className="link" onClick={() => void open(c.id)}>
                {c.title || `Conversation ${c.id.slice(0, 8)}`}
              </button>
              <button className="icon" title="Supprimer" onClick={() => void remove(c.id)}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="thread">
        <div className="messages">
          {lines.length === 0 && (
            <p className="muted">Posez une question financière pour commencer.</p>
          )}
          {lines.map((l, i) => (
            <div key={i} className={`bubble ${l.role}`}>
              {l.tools && l.tools.length > 0 && (
                <div className="tools">
                  {l.tools.map((t, j) => (
                    <span key={j} className="chip">🔧 {t}</span>
                  ))}
                </div>
              )}
              <div className="text">{l.content || (busy ? "…" : "")}</div>
              {l.warnings?.map((w, j) => (
                <div key={j} className="warning">⚠ {w}</div>
              ))}
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        {error && <p className="error">{error}</p>}

        <form onSubmit={(e) => void submit(e)} className="composer">
          <textarea
            value={input}
            maxLength={5000}
            rows={2}
            placeholder="Votre message (5000 caractères max)"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <div className="composer-actions">
            <label className="muted">
              <input
                type="checkbox"
                checked={useStream}
                onChange={(e) => setUseStream(e.target.checked)}
              />{" "}
              Streaming
            </label>
            {busy && useStream && (
              <button type="button" onClick={() => abortRef.current?.abort()}>Arrêter</button>
            )}
            <button className="primary" disabled={busy || !input.trim()}>Envoyer</button>
          </div>
        </form>
      </section>
    </div>
  );
}
