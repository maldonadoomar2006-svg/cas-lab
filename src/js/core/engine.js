/**
 * engine.js — Adaptador del motor para el navegador.
 * Toma los datos del almacenamiento local, llama al motor puro (policy-engine.js),
 * registra la decisión en auditoría y, si está disponible, la contrasta con el servidor.
 */
import { decidir, buscarSujeto } from "./policy-engine.js";
import { getEstado } from "./store.js";
import { registrar } from "./audit.js";

export const evaluar = sol => decidir(sol, getEstado());

/**
 * Evalúa y registra. Opciones:
 *  tipo: ACCESO | USUARIO | ROL | POLITICA | DISPOSITIVO …
 *  soloDenegados: el módulo registrará después el evento permitido con el detalle del cambio.
 *  simuladoPor: actor real cuando se evalúa en el simulador de pruebas.
 */
export async function evaluarYRegistrar(sol, { tipo = "ACCESO", recurso, operacion, soloDenegados = false, simuladoPor } = {}) {
  const r = evaluar(sol);
  if (soloDenegados && r.decision === "PERMITIDO") return r;
  const esAdministrativa = /:(crear|modificar|eliminar|asignar_rol|administrar)$/.test(r.permiso ?? sol.permiso ?? "");
  await registrar({
    tipo: r.decision === "DENEGADO" && esAdministrativa ? "ADMIN_NO_AUTORIZADO" : tipo,
    actor: sol.sujeto,
    recurso: recurso ?? sol.recursoId ?? sol.objetivo?.id ?? "—",
    operacion: operacion ?? sol.operacion ?? r.permiso ?? sol.permiso,
    resultado: r.decision,
    regla: r.regla,
    motivo: r.motivo + (r.adicionales?.length ? ` | También: ${r.adicionales.join("; ")}` : "") + (simuladoPor ? ` | Simulado por ${simuladoPor.id}` : "")
  });
  return r;
}

export const sujetoPorId = id => buscarSujeto(id, getEstado());

/**
 * Verificación del lado del servidor (Azure Functions). En local (Live Server) no existe y
 * se informa como "no disponible". El servidor evalúa con SUS datos, no con los del navegador.
 */
export async function verificarEnServidor(sol) {
  // En ejecución local (Live Server) no existe la API: se evita una petición fallida.
  if (["localhost", "127.0.0.1"].includes(location.hostname)) return { disponible: false, local: true };
  try {
    const resp = await fetch("/api/authorize", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sujetoId: sol.sujeto?.id ?? null, recursoId: sol.recursoId, operacion: sol.operacion, fecha: sol.fecha, contexto: sol.contexto })
    });
    if (resp.status === 401) return { disponible: false, estado: 401, motivo: "El servidor rechazó la petición (401): inicie sesión de plataforma con Microsoft Entra ID o GitHub." };
    if (!resp.ok) return { disponible: false, estado: resp.status };
    return { disponible: true, ...(await resp.json()) };
  } catch {
    return { disponible: false };
  }
}
