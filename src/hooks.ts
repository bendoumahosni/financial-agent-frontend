import { useCallback, useEffect, useState } from "react";
import { ApiError } from "./api/client";

export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 429) {
      return e.retryAfter
        ? `Trop de requêtes. Réessayez dans ${e.retryAfter} s.`
        : "Trop de requêtes. Réessayez dans un instant.";
    }
    return `${e.message} (${e.status})`;
  }
  return e instanceof Error ? e.message : "Erreur inconnue";
}

// Charge une ressource au montage et expose un `reload`.
export function useLoad<T>(loader: () => Promise<T>, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await loader());
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, reload, setError };
}
