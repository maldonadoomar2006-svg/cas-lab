/**
 * engine.js — Motor de autorización (PDP).
 * PARTE 3: versión inicial con los pasos necesarios para el módulo de identidades
 * (autenticación, cuenta activa, escalamiento, RBAC y condiciones SELF / REBAC-03).
 * La Parte 4 completa recursos, ABAC, ReBAC y ACL con la misma interfaz.
 *
 * Solicitud: { sujeto, permiso, objetivo?, rolNuevo?, operacion?, contexto? }
 * Respuesta: { decision: "PERMITIDO"|"DENEGADO", regla, motivo, cadena[] }
 */
import { permisoDe, NIVEL_ROL, ROLES } from "./rbac.js";
import { relaciones } from "./store.js";
import { registrar } from "./audit.js";

const permitir = (regla, motivo, cadena) => ({ decision: "PERMITIDO", regla, motivo, cadena });
const denegar  = (regla, motivo, cadena) => ({ decision: "DENEGADO",  regla, motivo, cadena });

/** Evaluadores de condiciones (permisos "cond"). Lo que no se puede evaluar se deniega. */
const CONDICIONES = {
  SELF: ({ sujeto, objetivo }) =>
    objetivo && objetivo.id === sujeto.id
      ? [true, "El usuario consulta su propio perfil"]
      : [false, "Un estudiante solo puede consultar su propio perfil"],

  "REBAC-03": ({ sujeto, objetivo }) => {
    if (!objetivo) return [false, "Se requiere un usuario objetivo"];
    const gruposDelProfesor = relaciones()
      .filter(r => r.sujeto === sujeto.id && r.relacion === "responsable_de")
      .map(r => r.objeto);
    const inscrito = relaciones().some(r =>
      r.sujeto === objetivo.id && r.relacion === "inscrito_en" && gruposDelProfesor.includes(r.objeto));
    return inscrito
      ? [true, `${objetivo.id} está inscrito en un grupo del que ${sujeto.id} es responsable`]
      : [false, `No existe relación ⟨${objetivo.id}, inscrito_en, grupo de ${sujeto.id}⟩`];
  }
};

export function evaluar(sol) {
  const { sujeto, permiso, objetivo, rolNuevo, operacion } = sol;
  const cadena = [];

  // 1. Autenticación
  if (!sujeto) return denegar("AUTH-01", "No existe una sesión válida", cadena);
  cadena.push("AUTH-01 ✓ sesión válida");

  // 2. Estado de la cuenta (ABAC-03)
  if (sujeto.estado !== "activo")
    return denegar("ABAC-03", `La cuenta ${sujeto.id} está deshabilitada`, cadena);
  cadena.push("ABAC-03 ✓ cuenta activa");

  // 4. Protección contra escalamiento y auto-bloqueo
  if (permiso === "usuarios:asignar_rol") {
    if (objetivo?.id === sujeto.id)
      return denegar("SEC-01", "Un usuario no puede modificar su propio rol", cadena);
    if (rolNuevo && (NIVEL_ROL[rolNuevo] ?? 99) > (NIVEL_ROL[sujeto.rol] ?? 0))
      return denegar("SEC-01", `No puede asignar el rol ${ROLES[rolNuevo]?.nombre ?? rolNuevo}, superior al suyo`, cadena);
  }
  if ((operacion === "desactivar" || permiso === "usuarios:eliminar") && objetivo?.id === sujeto.id)
    return denegar("SEC-02", "Un usuario no puede desactivar ni eliminar su propia cuenta", cadena);
  cadena.push("SEC ✓ sin escalamiento");

  // 5. RBAC
  const entrada = permisoDe(sujeto.rol, permiso);
  if (!entrada)
    return denegar("RBAC-00", `El rol ${ROLES[sujeto.rol]?.nombre ?? sujeto.rol} no tiene el permiso ${permiso} (denegar por defecto)`, cadena);
  if (entrada.tipo === "full") {
    cadena.push(`RBAC ✓ ${permiso}`);
    return permitir("RBAC-" + sujeto.rol.toUpperCase(), `El rol ${ROLES[sujeto.rol].nombre} tiene el permiso ${permiso}`, cadena);
  }

  // 6. Permiso condicionado
  cadena.push(`RBAC ◐ ${permiso} condicionado a ${entrada.condicion}`);
  const evaluador = CONDICIONES[entrada.condicion];
  if (!evaluador)
    return denegar(entrada.condicion, "Condición no evaluable en este contexto (denegar por defecto)", cadena);
  const [ok, motivo] = evaluador(sol);
  if (!ok) return denegar(entrada.condicion, motivo, cadena);
  cadena.push(`${entrada.condicion} ✓`);
  return permitir(entrada.condicion, motivo, cadena);
}

/** Evalúa y registra en auditoría. tipo: ACCESO, USUARIO, ROL, ADMIN_NO_AUTORIZADO… */
export async function evaluarYRegistrar(sol, { tipo = "ACCESO", recurso, operacion, soloDenegados = false } = {}) {
  const r = evaluar(sol);
  // soloDenegados: el módulo registrará después el evento permitido con el detalle del cambio.
  if (soloDenegados && r.decision === "PERMITIDO") return r;
  const esAdministrativa = /:(crear|modificar|eliminar|asignar_rol|administrar)$/.test(sol.permiso);
  await registrar({
    tipo: r.decision === "DENEGADO" && esAdministrativa ? "ADMIN_NO_AUTORIZADO" : tipo,
    actor: sol.sujeto,
    recurso: recurso ?? sol.objetivo?.id ?? "—",
    operacion: operacion ?? sol.permiso,
    resultado: r.decision,
    regla: r.regla,
    motivo: r.motivo
  });
  return r;
}
