/**
 * audit.js — Registro de auditoría de solo anexado (append-only).
 * Cada evento se encadena con el hash SHA-256 del anterior: si alguien altera
 * o borra un evento, la verificación de la cadena falla (Parte 9).
 * El módulo NO expone funciones para modificar ni eliminar eventos.
 */
import { sha256 } from "./crypto.js";

const KEY = "caslab:auditoria:v1";

function leer() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; }
}

let cola = Promise.resolve();

/**
 * Registra un evento. Campos: tipo, actor, recurso, operacion, resultado, regla, motivo.
 * Las escrituras se serializan para conservar el orden de la cadena.
 */
export function registrar(evento) {
  cola = cola.then(async () => {
    const eventos = leer();
    const previo = eventos.at(-1);
    const base = {
      id: "EV-" + String(eventos.length + 1).padStart(6, "0"),
      fecha: new Date().toISOString(),
      tipo: evento.tipo ?? "ACCESO",
      actorId: evento.actor?.id ?? "ANÓNIMO",
      actorNombre: evento.actor?.nombre ?? "Usuario no autenticado",
      actorRol: evento.actor?.rol ?? "—",
      recurso: evento.recurso ?? "—",
      operacion: evento.operacion ?? "—",
      resultado: evento.resultado ?? "INFO",
      regla: evento.regla ?? "—",
      motivo: evento.motivo ?? "",
      hashPrevio: previo?.hash ?? "GENESIS"
    };
    base.hash = await sha256(JSON.stringify(base));
    eventos.push(Object.freeze(base));
    localStorage.setItem(KEY, JSON.stringify(eventos));
    return base;
  });
  return cola;
}

/** Copia de solo lectura de los eventos (la vista no puede alterar el original). */
export function listar() {
  return leer().map(e => Object.freeze({ ...e }));
}
