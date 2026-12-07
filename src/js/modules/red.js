/**
 * red.js — Segmentación de red y ACL (RF10).
 * Simula una comunicación entre un origen y un destino (segmento o equipo)
 * y la evalúa con las reglas ACL del motor (evaluarACL), registrando el resultado.
 */
import { getEstado } from "../core/store.js";
import { evaluarACL, buscarRecurso } from "../core/policy-engine.js";
import { registrar } from "../core/audit.js";

/** Nodos de red: segmentos (VLAN) y equipos con su VLAN. */
export function nodos() {
  const s = getEstado();
  return [
    ...s.vlans.map(v => ({ id: `VLAN-${v.id}`, nombre: `Segmento VLAN ${v.id} · ${v.nombre}`, vlan: v.id, tipo: "segmento" })),
    ...s.resources.map(r => ({ id: r.id, nombre: r.nombre, vlan: r.vlan, tipo: r.tipo })),
    ...s.devices.map(d => ({ id: d.id, nombre: d.nombre, vlan: d.vlan, tipo: "dispositivo" }))
  ];
}
export const nodo = id => nodos().find(n => n.id === id) ?? null;

export async function simular(actor, origenId, destinoId, { registrarEvento = true } = {}) {
  const o = nodo(origenId), d = nodo(destinoId);
  if (!o || !d) return { permitido: false, regla: "RED-404", motivo: "Origen o destino inexistente" };
  const r = evaluarACL(o.vlan, d.vlan, getEstado().acl);
  if (registrarEvento) await registrar({
    tipo: "RED", actor, recurso: d.id, operacion: `conexión ${o.id} (VLAN ${o.vlan}) → ${d.id} (VLAN ${d.vlan})`,
    resultado: r.permitido ? "PERMITIDO" : "DENEGADO", regla: r.regla, motivo: r.motivo
  });
  return { ...r, origen: o, destino: d };
}

/** Las cinco condiciones mínimas de la sección 7.8. */
export const CONDICIONES = [
  { id: "C1", texto: "Los estudiantes no podrán acceder directamente al segmento de administración", origen: "VLAN-30", destino: "VLAN-10", esperado: false },
  { id: "C2", texto: "Los dispositivos IoT no podrán iniciar conexiones hacia los equipos de administración", origen: "D-SENS-01", destino: "R-SRV-ADM", esperado: false },
  { id: "C3", texto: "Los profesores podrán acceder a los servicios académicos autorizados", origen: "VLAN-20", destino: "R-SRV-ACAD", esperado: true },
  { id: "C4", texto: "Los administradores podrán consultar los recursos de los segmentos que les correspondan", origen: "VLAN-10", destino: "R-LAB-01", esperado: true },
  { id: "C5", texto: "Los equipos de estudiantes no podrán acceder directamente a los servidores de administración", origen: "R-PC-12", destino: "R-SRV-ADM", esperado: false }
];

export { buscarRecurso };
