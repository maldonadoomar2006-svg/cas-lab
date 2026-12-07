/**
 * plataforma.js — Autenticación de PLATAFORMA con Azure Static Web Apps (Microsoft Entra ID / GitHub).
 * SWA autentica al usuario y expone su identidad en /.auth/me (clientPrincipal).
 * Esto es AUTENTICACIÓN (quién eres); la AUTORIZACIÓN (qué puedes hacer) la decide el motor.
 * En ejecución local (Live Server) /.auth no existe: se informa como "solo disponible en Azure".
 */
export const LOGIN = {
  aad: "/.auth/login/aad?post_login_redirect_uri=/",
  github: "/.auth/login/github?post_login_redirect_uri=/"
};
export const LOGOUT = "/.auth/logout?post_logout_redirect_uri=/";
const esLocal = () => ["localhost", "127.0.0.1"].includes(location.hostname);

let cache;
export async function principalPlataforma() {
  if (cache !== undefined) return cache;
  if (esLocal()) return (cache = { disponible: false, local: true });
  try {
    const r = await fetch("/.auth/me", { cache: "no-store" });
    if (!r.ok) return (cache = { disponible: false });
    const { clientPrincipal } = await r.json();
    return (cache = { disponible: true, autenticado: !!clientPrincipal, principal: clientPrincipal });
  } catch { return (cache = { disponible: false }); }
}

/** Enmascara correo o usuario para mostrarlo sin exponer datos personales. */
export function enmascarar(texto = "") {
  const [u, d] = String(texto).split("@");
  const vis = u.slice(0, 2) + "•••";
  return d ? `${vis}@${d}` : vis;
}
export const nombreProveedor = p => ({ aad: "Microsoft Entra ID", github: "GitHub" }[p] ?? p);
