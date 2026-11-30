import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { initAuth } from "./auth/keycloak";
import "./index.css";

const root = createRoot(document.getElementById("root")!);

// On n'affiche l'application qu'une fois authentifié :
// "login-required" redirige vers Keycloak si besoin.
initAuth()
  .then(() =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  )
  .catch(() =>
    root.render(<p style={{ padding: 24 }}>Impossible de joindre le serveur d'authentification.</p>),
  );
