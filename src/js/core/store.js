/**
 * store.js — Persistencia del prototipo en localStorage.
 * ⚠ SIMULACIÓN ACADÉMICA: cualquier usuario puede editar localStorage con DevTools.
 * Por eso el servidor (/api/authorize, Parte 4) no confía en estos datos.
 */
import { SEED } from "../data/seed.js";

const KEY = "caslab:estado:v1";
let estado = null;

const clonar = o => JSON.parse(JSON.stringify(o));

export function cargar() {
  try {
    const crudo = localStorage.getItem(KEY);
    estado = crudo ? JSON.parse(crudo) : clonar(SEED);
    if (!estado.version || estado.version !== SEED.version) estado = clonar(SEED);
  } catch {
    estado = clonar(SEED);
  }
  guardar();
  return estado;
}

export function guardar() {
  try { localStorage.setItem(KEY, JSON.stringify(estado)); } catch { /* modo privado */ }
}

export function getEstado() {
  return estado ?? cargar();
}

/** Aplica un cambio y persiste. */
export function mutar(fn) {
  fn(getEstado());
  guardar();
}

/** Restablece usuarios, recursos y dispositivos. NO borra la auditoría. */
export function restablecerDemo() {
  estado = clonar(SEED);
  guardar();
}

export const buscarUsuario = id => getEstado().users.find(u => u.id === id) ?? null;
export const buscarPorUsuario = usuario => getEstado().users.find(u => u.usuario === usuario) ?? null;
export const relaciones = () => getEstado().relations;
