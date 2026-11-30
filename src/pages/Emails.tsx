import { useState } from "react";
import { addEmail, deleteEmail, listEmails } from "../api/client";
import type { EmailAddress } from "../api/types";
import { errorMessage, useLoad } from "../hooks";

export default function Emails() {
  const { data, loading, error, reload, setError } = useLoad(listEmails, [] as EmailAddress[]);
  const [email, setEmail] = useState("");
  const [info, setInfo] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    try {
      await addEmail(email.trim());
      setEmail("");
      setInfo("Un e-mail de confirmation a été envoyé. Cliquez sur le lien qu'il contient.");
      await reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function remove(id: string) {
    try {
      await deleteEmail(id);
      await reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="page">
      <h2>Adresses e-mail</h2>
      <p className="muted">
        Une adresse doit être confirmée avant de recevoir les résultats des tâches planifiées.
      </p>
      <form onSubmit={(e) => void add(e)} className="row">
        <input
          type="email"
          required
          value={email}
          placeholder="vous@exemple.com"
          onChange={(e) => setEmail(e.target.value)}
        />
        <button className="primary">Ajouter</button>
      </form>
      {info && <p className="ok-text">{info}</p>}
      {error && <p className="error">{error}</p>}
      {loading && <p className="muted">Chargement…</p>}
      <ul className="cards">
        {data.map((a) => (
          <li key={a.id}>
            <div>
              {a.email}{" "}
              <span className={`chip ${a.confirmed ? "good" : "wait"}`}>
                {a.confirmed ? "confirmée" : "en attente"}
              </span>
            </div>
            <button onClick={() => void remove(a.id)}>Supprimer</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
