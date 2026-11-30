import Keycloak from "keycloak-js";

const keycloak = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_URL,
  realm: import.meta.env.VITE_KEYCLOAK_REALM,
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID,
});

// Une seule initialisation, même si React appelle l'effet deux fois.
let initPromise: Promise<boolean> | null = null;

export function initAuth(): Promise<boolean> {
  initPromise ??= keycloak.init({
    onLoad: "login-required",
    pkceMethod: "S256",
    checkLoginIframe: false,
  });
  return initPromise;
}

// Appelé avant chaque requête : renouvelle le jeton s'il expire dans moins de 30 s.
export async function getToken(): Promise<string> {
  try {
    await keycloak.updateToken(30);
  } catch {
    await keycloak.login(); // session expirée : retour à l'écran de connexion
  }
  if (!keycloak.token) throw new Error("Non authentifié");
  return keycloak.token;
}

export function getUsername(): string {
  return keycloak.tokenParsed?.preferred_username ?? "";
}

export function logout(): Promise<void> {
  return keycloak.logout({ redirectUri: window.location.origin });
}
