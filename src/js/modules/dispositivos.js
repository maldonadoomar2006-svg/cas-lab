/**
 * dispositivos.js — Simulación de dispositivos IoT (RF09).
 * Operar (abrir/activar) → permiso dispositivos:operar.
 * Administrar (estado, confianza, permisos asociados) → dispositivos:administrar con detalle.
 * Un dispositivo también puede actuar como SUJETO (enviar eventos al servidor IoT).
 */
import { getEstado, mutar } from "../core/store.js";
import { evaluarYRegistrar, sujetoPorId } from "../core/engine.js";
import { registrar, listar } from "../core/audit.js";
import { ROLES } from "../core/rbac.js";

export const ACCION = { cerradura: "Abrir cerradura", sensor: "Activar sensor", monitoreo: "Consultar monitoreo" };
const ultimoEvento = () => listar().at(-1)?.id ?? null;

export async function operar(actor, id, { fecha } = {}) {
  const d = getEstado().devices.find(x => x.id === id);
  const r = await evaluarYRegistrar({ sujeto: actor, recursoId: id, operacion: "operar", fecha }, { tipo: "DISPOSITIVO", operacion: `operar · ${ACCION[d?.tipo] ?? "operar"}` });
  if (r.decision === "PERMITIDO") mutar(s => { s.devices.find(x => x.id === id).ultimaActividad = { fecha: new Date().toISOString(), por: actor.id, accion: ACCION[d.tipo] }; });
  return { r, evento: ultimoEvento() };
}

async function administrar(actor, id, detalle, aplicar, descripcion) {
  const r = await evaluarYRegistrar({ sujeto: actor, recursoId: id, operacion: "administrar", detalle }, { tipo: "DISPOSITIVO", operacion: `administrar · ${detalle}`, soloDenegados: true });
  if (r.decision !== "PERMITIDO") return { r, evento: ultimoEvento() };
  const antes = descripcion(getEstado().devices.find(x => x.id === id));
  mutar(s => aplicar(s.devices.find(x => x.id === id)));
  const despues = descripcion(getEstado().devices.find(x => x.id === id));
  await registrar({ tipo: "DISPOSITIVO", actor, recurso: id, operacion: `administrar · ${detalle}`, resultado: "PERMITIDO", regla: r.regla, motivo: `${antes} → ${despues}` });
  return { r, evento: ultimoEvento() };
}

export const cambiarEstado = (actor, id) =>
  administrar(actor, id, "cambiar_estado", d => { d.estado = d.estado === "habilitado" ? "deshabilitado" : "habilitado"; }, d => `estado ${d.estado}`);

export const cambiarConfianza = (actor, id) =>
  administrar(actor, id, "cambiar_confianza", d => { d.confiable = !d.confiable; }, d => (d.confiable ? "confiable" : "no confiable"));

export function modificarPermisos(actor, id, roles) {
  const validos = roles.filter(r => ROLES[r]);
  return administrar(actor, id, "modificar_permisos", d => { d.rolesPermitidos = validos; }, d => `permisos [${d.rolesPermitidos.join(", ")}]`);
}

/** El dispositivo actúa como sujeto: envía un evento a un recurso (por defecto, el servidor IoT). */
export async function emitirEvento(actor, id, destino = "R-SRV-IOT", { fecha } = {}) {
  const sujeto = sujetoPorId(id);
  const r = await evaluarYRegistrar({ sujeto, recursoId: destino, operacion: "usar", fecha }, { tipo: "DISPOSITIVO", operacion: `evento IoT → ${destino}`, simuladoPor: actor });
  return { r, evento: ultimoEvento() };
}

/** Pruebas mínimas del PDF (sección 7.7) con fecha fija reproducible. */
const LUNES = "2026-12-07T10:00:00-06:00";
export const PRUEBAS_IOT = [
  { id: "IOT-1", texto: "Un usuario autorizado solicita abrir la cerradura", esperado: "PERMITIDO", ejecutar: () => operar(sujetoPorId("U-002"), "D-LOCK-01", { fecha: LUNES }), detalle: "U-002 (profesor) → D-LOCK-01 : operar" },
  { id: "IOT-2", texto: "Un usuario sin permisos intenta activar el dispositivo", esperado: "DENEGADO", ejecutar: () => operar(sujetoPorId("U-006"), "D-SENS-01", { fecha: LUNES }), detalle: "U-006 (estudiante) → D-SENS-01 : operar" },
  { id: "IOT-3", texto: "Un dispositivo deshabilitado intenta realizar una operación", esperado: "DENEGADO", ejecutar: actor => emitirEvento(actor, "D-MON-01", "R-SRV-IOT", { fecha: LUNES }), detalle: "D-MON-01 (deshabilitado) → R-SRV-IOT : usar" },
  { id: "IOT-4", texto: "Un administrador modifica los permisos de un dispositivo", esperado: "PERMITIDO", ejecutar: () => {
      const d = getEstado().devices.find(x => x.id === "D-SENS-01");
      const roles = d.rolesPermitidos.includes("profesor") ? d.rolesPermitidos.filter(r => r !== "profesor") : [...d.rolesPermitidos, "profesor"];
      return modificarPermisos(sujetoPorId("U-001"), "D-SENS-01", roles);
    }, detalle: "U-001 (admin) → D-SENS-01 : administrar · modificar_permisos" },
  { id: "IOT-5", texto: "Se registra una operación no autorizada", esperado: "DENEGADO", ejecutar: () => modificarPermisos(sujetoPorId("U-004"), "D-LOCK-01", ["admin"]), detalle: "U-004 (técnico) → D-LOCK-01 : administrar · modificar_permisos" }
];
