import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { checkReady } from "../api/client";
import { getUsername, logout } from "../auth/keycloak";

export default function Layout() {
  const [ready, setReady] = useState<boolean | null>(null);

  useEffect(() => {
    void checkReady().then(setReady);
  }, []);

  return (
    <div className="app">
      <header className="topbar">
        <strong>Financial Agent</strong>
        <nav>
          <NavLink to="/" end>Chat</NavLink>
          <NavLink to="/memories">Mémoires</NavLink>
          <NavLink to="/emails">E-mails</NavLink>
          <NavLink to="/schedules">Tâches planifiées</NavLink>
        </nav>
        <div className="topbar-right">
          <span
            className={`dot ${ready === null ? "" : ready ? "ok" : "ko"}`}
            title={ready ? "API prête" : "API indisponible"}
          />
          <span>{getUsername()}</span>
          <button onClick={() => void logout()}>Déconnexion</button>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
