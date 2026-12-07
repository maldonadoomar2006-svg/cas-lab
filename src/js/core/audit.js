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

/**
 * Verifica la integridad de la cadena: recalcula el hash de cada evento y comprueba
 * que hashPrevio coincide con el hash del evento anterior. Cualquier edición o
 * eliminación manual (p. ej., desde DevTools) rompe la cadena y se detecta aquí.
 */
export async function verificar() {
  const eventos = leer();
  let previo = "GENESIS";
  for (let i = 0; i < eventos.length; i++) {
    const { hash, ...base } = eventos[i];
    if (base.hashPrevio !== previo) return { integra: false, total: eventos.length, eventoId: base.id ?? `#${i + 1}`, motivo: "El enlace con el evento anterior no coincide (evento eliminado o reordenado)" };
    if (await sha256(JSON.stringify(base)) !== hash) return { integra: false, total: eventos.length, eventoId: base.id ?? `#${i + 1}`, motivo: "El contenido del evento fue modificado después de registrarse" };
    previo = hash;
  }
  return { integra: true, total: eventos.length };
}

/** Exportación: CSV con protección contra inyección de fórmulas (=, +, -, @) o JSON. */
const CAMPOS = ["id", "fecha", "tipo", "actorId", "actorNombre", "actorRol", "recurso", "operacion", "resultado", "regla", "motivo", "hashPrevio", "hash"];
export function aCSV(eventos) {
  const celda = v => {
    let s = String(v ?? "");
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };
  return "﻿" + [CAMPOS.join(","), ...eventos.map(e => CAMPOS.map(c => celda(e[c])).join(","))].join("\r\n");
}
export const aJSON = eventos => JSON.stringify({ exportado: new Date().toISOString(), total: eventos.length, eventos }, null, 2);
