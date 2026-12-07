/**
 * session.js — Mecanismo de identificación del prototipo.
 * Inicio de sesión de demostración con usuario + contraseña (comparación de hash).
 * La Parte 6 agrega la autenticación integrada de Azure Static Web Apps (/.auth, Entra ID / GitHub).
 */
import { buscarPorUsuario, buscarUsuario } from "./store.js";
import { hashPassword } from "./crypto.js";
import { registrar } from "./audit.js";

const KEY = "caslab:sesion";

export function usuarioActual() {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY));
    return s ? buscarUsuario(s.userId) : null;
  } catch { return null; }
}

export async function iniciarSesion(usuario, password) {
  const u = buscarPorUsuario(String(usuario).trim().toLowerCase());
  // Mensaje genérico: no revela si el usuario existe (evita enumeración).
  const generico = { ok: false, mensaje: "Usuario o contraseña incorrectos." };
  if (!u) {
    await registrar({ tipo: "LOGIN", recurso: "SESION", operacion: "iniciar_sesion", resultado: "DENEGADO", regla: "AUTH-02", motivo: "Usuario inexistente" });
    return generico;
  }
  const hash = await hashPassword(u.salt, password);
  if (hash !== u.passwordHash) {
    await registrar({ tipo: "LOGIN", actor: u, recurso: "SESION", operacion: "iniciar_sesion", resultado: "DENEGADO", regla: "AUTH-02", motivo: "Contraseña incorrecta" });
    return generico;
  }
  if (u.estado !== "activo") {
    await registrar({ tipo: "LOGIN", actor: u, recurso: "SESION", operacion: "iniciar_sesion", resultado: "DENEGADO", regla: "ABAC-03", motivo: "Cuenta deshabilitada" });
    return { ok: false, mensaje: "La cuenta está deshabilitada. Contacte al administrador." };
  }
  sessionStorage.setItem(KEY, JSON.stringify({ userId: u.id, inicio: new Date().toISOString() }));
  await registrar({ tipo: "LOGIN", actor: u, recurso: "SESION", operacion: "iniciar_sesion", resultado: "PERMITIDO", regla: "AUTH-01", motivo: "Credenciales válidas" });
  return { ok: true, usuario: u };
}

export async function cerrarSesion() {
  const u = usuarioActual();
  sessionStorage.removeItem(KEY);
  if (u) await registrar({ tipo: "LOGOUT", actor: u, recurso: "SESION", operacion: "cerrar_sesion", resultado: "INFO", regla: "—", motivo: "Cierre de sesión voluntario" });
}
