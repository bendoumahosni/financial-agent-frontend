import { useState } from "react";
import {
  createSchedule,
  deleteSchedule,
  enableSchedule,
  listEmails,
  listSchedules,
} from "../api/client";
import type { EmailAddress, Schedule } from "../api/types";
import { errorMessage, useLoad } from "../hooks";

export default function Schedules() {
  const schedules = useLoad(listSchedules, [] as Schedule[]);
  const emails = useLoad(listEmails, [] as EmailAddress[]);

  const [prompt, setPrompt] = useState("");
  const [emailId, setEmailId] = useState("");
  const [time, setTime] = useState("08:30");
  const [timezone, setTimezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const [error, setError] = useState("");

  const confirmed = emails.data.filter((e) => e.confirmed);
  const emailOf = (id: string) => emails.data.find((e) => e.id === id)?.email ?? id;

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const chosen = emailId || confirmed[0]?.id;
    if (!chosen) return;
    try {
      await createSchedule({
        prompt: prompt.trim(),
        email_id: chosen,
        run_at_time: time,
        timezone,
      });
      setPrompt("");
      await schedules.reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function act(fn: () => Promise<unknown>) {
    setError("");
    try {
      await fn();
      await schedules.reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="page">
      <h2>Tâches planifiées</h2>
      <p className="muted">
        L'agent exécute votre consigne chaque jour à l'heure choisie et envoie le résultat par e-mail.
      </p>

      {confirmed.length === 0 && !emails.loading ? (
        <p className="warning">Ajoutez et confirmez d'abord une adresse e-mail (onglet E-mails).</p>
      ) : (
        <form onSubmit={(e) => void create(e)} className="stack">
          <textarea
            required
            maxLength={2000}
            rows={3}
            value={prompt}
            placeholder="Ex. : Résume le cours de l'EUR/USD et les actualités de la BCE."
            onChange={(e) => setPrompt(e.target.value)}
          />
          <div className="row">
            <select value={emailId} onChange={(e) => setEmailId(e.target.value)}>
              {confirmed.map((a) => (
                <option key={a.id} value={a.id}>{a.email}</option>
              ))}
            </select>
            <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
            <input
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              placeholder="Europe/Paris"
            />
            <button className="primary">Planifier</button>
          </div>
        </form>
      )}

      {error && <p className="error">{error}</p>}
      {schedules.error && <p className="error">{schedules.error}</p>}
      {schedules.loading && <p className="muted">Chargement…</p>}

      <ul className="cards">
        {schedules.data.map((s) => (
          <li key={s.id}>
            <div>
              <strong>{s.run_at_time}</strong> ({s.timezone}) → {emailOf(s.email_id)}
              {s.enabled !== undefined && (
                <span className={`chip ${s.enabled ? "good" : "wait"}`}>
                  {s.enabled ? "active" : "désactivée"}
                </span>
              )}
              <pre>{s.prompt}</pre>
            </div>
            <div className="row">
              {s.enabled === false && (
                <button onClick={() => void act(() => enableSchedule(s.id))}>Activer</button>
              )}
              <button onClick={() => void act(() => deleteSchedule(s.id))}>Supprimer</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
