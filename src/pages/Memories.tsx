import { deleteAllMemories, deleteMemory, listMemories } from "../api/client";
import type { Memory } from "../api/types";
import { errorMessage, useLoad } from "../hooks";

function show(value: unknown): string {
  return typeof value === "string" ? value : JSON.stringify(value, null, 2);
}

export default function Memories() {
  const { data, loading, error, reload, setError } = useLoad(listMemories, [] as Memory[]);

  async function remove(key: string) {
    try {
      await deleteMemory(key);
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  async function removeAll() {
    if (!window.confirm("Effacer toute la mémoire de l'agent ?")) return;
    try {
      await deleteAllMemories();
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <div className="page">
      <h2>Mémoire longue</h2>
      <p className="muted">Ce que l'agent a retenu de vous d'une conversation à l'autre.</p>
      {loading && <p className="muted">Chargement…</p>}
      {error && <p className="error">{error}</p>}
      {!loading && data.length === 0 && <p className="muted">Aucune mémoire enregistrée.</p>}
      <ul className="cards">
        {data.map((m) => (
          <li key={m.key}>
            <div>
              <strong>{m.key}</strong>
              <pre>{show(m.value)}</pre>
            </div>
            <button onClick={() => void remove(m.key)}>Supprimer</button>
          </li>
        ))}
      </ul>
      {data.length > 0 && (
        <button className="danger" onClick={() => void removeAll()}>Tout effacer</button>
      )}
    </div>
  );
}
