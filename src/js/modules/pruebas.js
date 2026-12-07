/**
 * pruebas.js — Ejecución y consulta de resultados de pruebas (RF11).
 * Ejecuta P01–P15, las pruebas negativas N01–N10 y las condiciones de red C1–C5.
 * Guarda la última ejecución para consultarla después desde el Panel principal.
 */
import { evaluarYRegistrar, sujetoPorId } from "../core/engine.js";
import { CASOS, NEGATIVOS } from "../data/casos-prueba.js";
import { CONDICIONES, simular } from "./red.js";

const KEY = "caslab:pruebas:v1";

export function ultimaEjecucion() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}

export async function ejecutarTodas(actor) {
  const resultados = [];
  for (const c of [...CASOS, ...NEGATIVOS]) {
    const sol = { sujeto: c.sujeto ? sujetoPorId(c.sujeto) : null, recursoId: c.recurso, operacion: c.operacion, permiso: c.permiso,
      fecha: c.fecha, rolNuevo: c.rolNuevo, detalle: c.detalle, contexto: c.contexto };
    const r = await evaluarYRegistrar(sol, { tipo: "PRUEBA", simuladoPor: actor, recurso: c.recurso ?? c.permiso, operacion: c.operacion ?? c.permiso });
    resultados.push({ id: c.id, suite: c.id.startsWith("P") ? "Casos mínimos" : "Pruebas negativas", escenario: c.escenario,
      solicitud: `${c.sujeto ?? "anónimo"} → ${c.recurso ?? c.permiso}${c.operacion ? " : " + c.operacion : ""}`,
      esperado: c.esperado, obtenido: r.decision, regla: r.regla, motivo: r.motivo, ok: r.decision === c.esperado });
  }
  for (const c of CONDICIONES) {
    const r = await simular(actor, c.origen, c.destino);
    resultados.push({ id: c.id, suite: "Condiciones de red", escenario: c.texto, solicitud: `${c.origen} → ${c.destino}`,
      esperado: c.esperado ? "PERMITIDO" : "DENEGADO", obtenido: r.permitido ? "PERMITIDO" : "DENEGADO", regla: r.regla, motivo: r.motivo, ok: r.permitido === c.esperado });
  }
  const ejecucion = { fecha: new Date().toISOString(), por: actor.id, resultados };
  try { localStorage.setItem(KEY, JSON.stringify(ejecucion)); } catch { /* sin almacenamiento */ }
  return ejecucion;
}

export function aCSV(ejecucion) {
  const c = v => `"${String(v ?? "").replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  const campos = ["id", "suite", "escenario", "solicitud", "esperado", "obtenido", "regla", "motivo", "ok"];
  return "﻿" + [campos.join(","), ...ejecucion.resultados.map(r => campos.map(k => c(k === "ok" ? (r.ok ? "Sí" : "No") : r[k])).join(","))].join("\r\n");
}
