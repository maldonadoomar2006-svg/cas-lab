/**
 * politicas.js — Administración de políticas ABAC y relaciones ReBAC (RF04).
 * Toda modificación se autoriza como ⟨SYS-POLICIES, modificar⟩ y se audita con valor anterior y nuevo.
 */
import { getEstado, mutar } from "../core/store.js";
import { evaluarYRegistrar } from "../core/engine.js";
import { registrar } from "../core/audit.js";

export const RELACIONES = {
  responsable_de: "Profesor responsable de un grupo académico (REBAC-01)",
  asignado_a: "Técnico asignado a un equipo (REBAC-02)",
  inscrito_en: "Estudiante inscrito en un grupo académico (REBAC-03)"
};
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

async function autorizar(actor) {
  return evaluarYRegistrar({ sujeto: actor, recursoId: "SYS-POLICIES", operacion: "modificar" }, { tipo: "POLITICA", soloDenegados: true });
}

export async function alternarPolitica(actor, id) {
  const r = await autorizar(actor);
  if (r.decision !== "PERMITIDO") return { r };
  const p = getEstado().politicas[id];
  if (!p) return { r, errores: ["Política inexistente."] };
  if (p.bloqueada) return { r, errores: [`${id} es un control base y no puede desactivarse.`] };
  const antes = p.activa;
  mutar(s => { s.politicas[id].activa = !antes; });
  await registrar({ tipo: "POLITICA", actor, recurso: id, operacion: "politicas:modificar", resultado: "PERMITIDO", regla: r.regla, motivo: `${id} ${antes ? "activa → inactiva" : "inactiva → activa"}` });
  return { r };
}

export async function modificarHorario(actor, rol, inicio, fin) {
  const r = await autorizar(actor);
  if (r.decision !== "PERMITIDO") return { r };
  if (!HHMM.test(inicio) || !HHMM.test(fin) || inicio >= fin) return { r, errores: ["Horario inválido: use HH:MM y una hora de inicio menor que la de fin."] };
  const h = getEstado().politicas["ABAC-02"].horarios[rol];
  const antes = `${h.inicio}–${h.fin}`;
  mutar(s => Object.assign(s.politicas["ABAC-02"].horarios[rol], { inicio, fin }));
  await registrar({ tipo: "POLITICA", actor, recurso: "ABAC-02", operacion: "politicas:modificar", resultado: "PERMITIDO", regla: r.regla, motivo: `Horario de ${rol}: ${antes} → ${inicio}–${fin}` });
  return { r };
}

export async function agregarRelacion(actor, sujeto, relacion, objeto) {
  const r = await autorizar(actor);
  if (r.decision !== "PERMITIDO") return { r };
  const s = getEstado();
  if (!RELACIONES[relacion] || !s.users.some(u => u.id === sujeto) || !s.resources.some(x => x.id === objeto)) return { r, errores: ["Tupla inválida."] };
  if (s.relations.some(t => t.sujeto === sujeto && t.relacion === relacion && t.objeto === objeto)) return { r, errores: ["La relación ya existe."] };
  mutar(st => st.relations.push({ sujeto, relacion, objeto }));
  await registrar({ tipo: "POLITICA", actor, recurso: objeto, operacion: "rebac:agregar", resultado: "PERMITIDO", regla: r.regla, motivo: `Nueva tupla ⟨${sujeto}, ${relacion}, ${objeto}⟩` });
  return { r };
}

export async function eliminarRelacion(actor, t) {
  const r = await autorizar(actor);
  if (r.decision !== "PERMITIDO") return { r };
  mutar(st => { st.relations = st.relations.filter(x => !(x.sujeto === t.sujeto && x.relacion === t.relacion && x.objeto === t.objeto)); });
  await registrar({ tipo: "POLITICA", actor, recurso: t.objeto, operacion: "rebac:eliminar", resultado: "PERMITIDO", regla: r.regla, motivo: `Tupla eliminada ⟨${t.sujeto}, ${t.relacion}, ${t.objeto}⟩` });
  return { r };
}
