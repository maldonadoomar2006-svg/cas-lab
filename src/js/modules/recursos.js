/**
 * recursos.js — Módulo de recursos protegidos (RF03).
 * Registro y modificación pasan siempre por el motor de autorización.
 */
import { getEstado, mutar } from "../core/store.js";
import { evaluar, evaluarYRegistrar } from "../core/engine.js";
import { registrar } from "../core/audit.js";
import { DEPARTAMENTOS } from "../data/seed.js";

export const TIPOS = { laboratorio: "Laboratorio", equipo: "Equipo de cómputo", servidor: "Servidor", grupo_academico: "Recurso de grupo académico" };
export const CLASIFICACIONES = ["Pública interna", "Interna", "Restringida", "Confidencial"];
export const VLAN_IDS = [10, 20, 30, 40, 50];

/** Relación ReBAC que describe a quién pertenece un recurso. */
export function relacionDe(recursoId) {
  const r = getEstado().relations.find(x => x.objeto === recursoId && (x.relacion === "responsable_de" || x.relacion === "asignado_a"));
  return r ? { ...r, nombre: getEstado().users.find(u => u.id === r.sujeto)?.nombre ?? r.sujeto } : null;
}

/** Recursos que el actor puede consultar (evaluación por recurso, sin registrar cada fila). */
export function recursosVisibles(actor) {
  return getEstado().resources.filter(r => evaluar({ sujeto: actor, recursoId: r.id, operacion: "consultar" }).decision === "PERMITIDO");
}

export function validarRecurso(d) {
  const e = [];
  if (!/^R-[A-Z0-9-]{2,20}$/.test(d.id ?? "")) e.push("ID: formato R-XXXX (mayúsculas, números y guiones).");
  else if (getEstado().resources.some(r => r.id === d.id)) e.push("Ya existe un recurso con ese ID.");
  if (!d.nombre || d.nombre.length < 3 || d.nombre.length > 60 || /[<>]/.test(d.nombre)) e.push("Nombre: 3 a 60 caracteres, sin < >.");
  if (!TIPOS[d.tipo]) e.push("Tipo inválido.");
  if (!DEPARTAMENTOS.includes(d.departamento)) e.push("Departamento inválido.");
  if (!CLASIFICACIONES.includes(d.clasificacion)) e.push("Clasificación inválida.");
  if (!VLAN_IDS.includes(Number(d.vlan))) e.push("VLAN inválida.");
  return e;
}

export async function registrarRecurso(actor, d) {
  const r = await evaluarYRegistrar({ sujeto: actor, permiso: "recursos:crear" }, { tipo: "RECURSO", recurso: d.id || "—", operacion: "recursos:crear", soloDenegados: true });
  if (r.decision !== "PERMITIDO") return { r };
  const errores = validarRecurso(d);
  if (errores.length) return { r, errores };
  const nuevo = { id: d.id, nombre: d.nombre.trim(), tipo: d.tipo, departamento: d.departamento, clasificacion: d.clasificacion, vlan: Number(d.vlan), estado: "operativo" };
  mutar(s => {
    s.resources.push(nuevo);
    if (d.responsable) s.relations.push({ sujeto: d.responsable, relacion: d.tipo === "equipo" ? "asignado_a" : "responsable_de", objeto: d.id });
  });
  await registrar({ tipo: "RECURSO", actor, recurso: d.id, operacion: "recursos:crear", resultado: "PERMITIDO", regla: r.regla, motivo: `Alta de ${nuevo.nombre} (${nuevo.clasificacion}, VLAN ${nuevo.vlan})` });
  return { r, recurso: nuevo };
}

/** Modificación: alterna el estado operativo ↔ mantenimiento (P03 / P04 / P12 / P13). */
export async function cambiarEstadoRecurso(actor, id, { fecha, contexto } = {}) {
  const r = await evaluarYRegistrar({ sujeto: actor, recursoId: id, operacion: "modificar", fecha, contexto }, { tipo: "ACCESO", soloDenegados: true });
  if (r.decision !== "PERMITIDO") return { r };
  let nuevo;
  mutar(s => { const x = s.resources.find(y => y.id === id); x.estado = x.estado === "operativo" ? "mantenimiento" : "operativo"; nuevo = x.estado; });
  await registrar({ tipo: "ACCESO", actor, recurso: id, operacion: "modificar", resultado: "PERMITIDO", regla: r.regla, motivo: `${r.motivo}. Estado → ${nuevo}` });
  return { r };
}
