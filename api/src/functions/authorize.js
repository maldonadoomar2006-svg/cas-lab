/**
 * POST /api/authorize — Motor de autorización del lado del SERVIDOR (Azure Functions administrada).
 * Ejecuta el mismo policy-engine.js que el navegador, pero con los datos del servidor:
 * el rol, el estado y las relaciones se toman de aquí, NUNCA de lo que envía el cliente.
 */
import { app } from "@azure/functions";
import { decidir, buscarSujeto } from "../shared/policy-engine.js";
import { SEED } from "../shared/seed.js";

/** Lee la identidad autenticada que Azure Static Web Apps inyecta en el encabezado x-ms-client-principal. */
function principalDe(request) {
  const h = request.headers.get("x-ms-client-principal");
  if (!h) return null;
  try { return JSON.parse(Buffer.from(h, "base64").toString("utf8")); } catch { return null; }
}
const enmascarar = (t = "") => { const [u, d] = String(t).split("@"); return u.slice(0, 2) + "•••" + (d ? "@" + d : ""); };

const ID = /^[A-Z0-9-]{2,30}$/i;
const OPS = ["consultar", "usar", "modificar", "autorizar", "operar", "administrar", "exportar", "eliminar", "asignar_rol"];

app.http("authorize", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "authorize",
  handler: async (request, context) => {
    // Defensa en profundidad: además de la regla de ruta (allowedRoles: authenticated), se verifica aquí.
    const principal = principalDe(request);
    if (!principal?.userRoles?.includes("authenticated"))
      return { status: 401, jsonBody: { decision: "DENEGADO", regla: "AUTH-01", motivo: "Se requiere autenticación de plataforma (Microsoft Entra ID o GitHub)" } };

    let body;
    try { body = await request.json(); } catch { return { status: 400, jsonBody: { error: "Cuerpo JSON inválido" } }; }
    const { sujetoId = null, recursoId, operacion, fecha, contexto = {} } = body ?? {};

    // Validación de entradas
    if (sujetoId !== null && !ID.test(String(sujetoId))) return { status: 400, jsonBody: { error: "sujetoId inválido" } };
    if (!ID.test(String(recursoId ?? ""))) return { status: 400, jsonBody: { error: "recursoId inválido" } };
    if (!OPS.includes(operacion)) return { status: 400, jsonBody: { error: "operación inválida" } };
    if (fecha && Number.isNaN(Date.parse(fecha))) return { status: 400, jsonBody: { error: "fecha inválida" } };

    const sujeto = sujetoId ? buscarSujeto(sujetoId, SEED) : null;
    const resultado = decidir({
      sujeto, recursoId, operacion, fecha,
      contexto: { vlanOrigen: contexto.vlanOrigen, dispositivoConfiable: contexto.dispositivoConfiable }
    }, SEED);

    // Registro del lado del servidor (visible en los logs de la función)
    context.log(JSON.stringify({ evento: "decision", proveedor: principal.identityProvider, usuarioPlataforma: principal.userId, sujetoId, recursoId, operacion, decision: resultado.decision, regla: resultado.regla }));
    return { status: 200, jsonBody: { ...resultado, fuente: "servidor", evaluadoEn: new Date().toISOString(),
      identidadPlataforma: { proveedor: principal.identityProvider, usuario: enmascarar(principal.userDetails) } } };
  }
});
