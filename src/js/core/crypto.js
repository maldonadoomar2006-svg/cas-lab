/** crypto.js — Utilidades criptográficas con la Web Crypto API (sin dependencias). */

export async function sha256(texto) {
  const datos = new TextEncoder().encode(texto);
  const digest = await crypto.subtle.digest("SHA-256", datos);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

export function salAleatoria(bytes = 16) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return [...a].map(b => b.toString(16).padStart(2, "0")).join("");
}

/** Hash de contraseña: SHA-256(sal + ":" + contraseña).
 *  Prototipo académico. En producción: Argon2id/bcrypt en el servidor o, mejor, delegar en el IdP (Entra ID). */
export function hashPassword(sal, password) {
  return sha256(`${sal}:${password}`);
}
