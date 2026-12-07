/**
 * policy-engine.js — Motor de decisión PURO (PDP). No usa navegador, DOM ni almacenamiento.
 * El MISMO archivo se ejecuta en el navegador (simulación) y en Azure Functions (/api/authorize),
 * donde se evalúa contra los datos del servidor y no contra lo que envía el cliente.
 *
 * Solicitud (sol):
 *   { sujeto, recursoId?, operacion?, permiso?, objetivo?, rolNuevo?, detalle?, fecha?, contexto? }
 *   contexto = { vlanOrigen?, dispositivoConfiable? }
 * Datos: { users, relations, resources, devices, acl, politicas }
 * Respuesta: { decision, regla, motivo, cadena[], adicionales[], permiso, recursoId, fecha }
 *
 * Orden: 1 AUTH → 2 estado → 3 recurso/operación → 4 escalamiento → 5 RBAC → 6 ReBAC
 *        → 7 ABAC → 8 ACL → resultado. Estrategia: denegación prioritaria + denegar por defecto.
 */
import { permisoDe, nombreRol, NIVEL_ROL } from "./rbac.js";

export const VLAN_POR_ROL = { admin: 10, tecnico: 10, auditor: 10, profesor: 20, estudiante: 30, iot: 40 };
const RESTRINGIDAS = ["Restringida", "Confidencial"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const PERMISOS_ADMIN = /^(usuarios:(crear|modificar|eliminar|asignar_rol)|recursos:crear|politicas:modificar|dispositivos:administrar)$/;

export const RECURSOS_SISTEMA = [
  { id: "SYS-POLICIES", nombre: "Políticas de autorización", tipo: "sistema", departamento: "TI", clasificacion: "Restringida", vlan: 10 },
  { id: "SYS-AUDIT", nombre: "Registro de auditoría", tipo: "sistema", departamento: "Contraloría", clasificacion: "Confidencial", vlan: 10 }
];

/** Operaciones válidas por tipo de recurso. */
export function operacionesDe(recurso) {
  if (recurso.id === "SYS-POLICIES") return ["consultar", "modificar"];
  if (recurso.id === "SYS-AUDIT") return ["consultar", "exportar", "modificar", "eliminar"];
  if (recurso.tipo === "dispositivo") return ["consultar", "operar", "administrar"];
  if (recurso.tipo === "usuario") return ["consultar", "modificar", "asignar_rol", "eliminar"];
  if (recurso.tipo === "servidor") return ["consultar", "usar", "modificar"];
  return ["consultar", "usar", "modificar", "autorizar"];
}

/** Traduce ⟨recurso, operación⟩ al permiso RBAC requerido. */
export function permisoPara(recurso, operacion) {
  if (recurso.id === "SYS-POLICIES") return `politicas:${operacion}`;
  if (recurso.id === "SYS-AUDIT") return `auditoria:${operacion}`;
  if (recurso.tipo === "usuario") return `usuarios:${operacion}`;
  if (recurso.tipo === "dispositivo") return operacion === "consultar" ? "recursos:consultar" : `dispositivos:${operacion}`;
  if (operacion === "autorizar") return "solicitudes:autorizar";
  return `recursos:${operacion}`;
}

/** Un dispositivo IoT puede actuar como sujeto con el rol técnico "iot". */
export const sujetoDesdeDispositivo = d => ({ id: d.id, nombre: d.nombre, rol: "iot", estado: d.estado, confiable: d.confiable, vlan: d.vlan, departamento: d.departamento, esDispositivo: true });

export function buscarSujeto(id, datos) {
  const u = datos.users.find(x => x.id === id);
  if (u) return u;
  const d = datos.devices.find(x => x.id === id);
  return d ? sujetoDesdeDispositivo(d) : null;
}

/** Busca cualquier objeto protegido por su ID: recurso, dispositivo, recurso del sistema o usuario. */
export function buscarRecurso(id, datos) {
  const r = datos.resources.find(x => x.id === id) ?? RECURSOS_SISTEMA.find(x => x.id === id);
  if (r) return r;
  const d = datos.devices.find(x => x.id === id);
  if (d) return { ...d, subtipo: d.tipo, tipo: "dispositivo", clasificacion: d.nivelAcceso };
  const u = datos.users.find(x => x.id === id);
  if (u) return { id: u.id, nombre: u.nombre, tipo: "usuario", departamento: u.departamento, clasificacion: "Confidencial", usuario: u };
  return null;
}

/** Evalúa las reglas ACL en orden. */
export function evaluarACL(origen, destino, acl) {
  if (origen === destino) return { permitido: true, regla: "ACL-SEG", motivo: `Tráfico dentro de la misma VLAN ${origen}` };
  const regla = acl.find(a => (a.origen === origen || a.origen === "*") && (a.destino === destino || a.destino === "*"));
  if (!regla) return { permitido: false, regla: "ACL-00", motivo: `Ninguna regla ACL permite VLAN ${origen} → VLAN ${destino} (denegar por defecto)` };
  return { permitido: regla.accion === "PERMITIR", regla: regla.id, motivo: `${regla.descripcion} (VLAN ${origen} → VLAN ${destino})` };
}

/**
 * Día y hora en la zona horaria del laboratorio. Sin esto, el navegador (hora de México)
 * y Azure Functions (UTC) evaluarían ABAC-02 con horas distintas para la misma solicitud.
 */
export const ZONA_LAB = "America/Mexico_City";
const DIA_NUM = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
function horaLocal(fecha, zona = ZONA_LAB) {
  const partes = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zona, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(fecha).map(p => [p.type, p.value]));
  return { dia: DIA_NUM[partes.weekday], h: Number(partes.hour), m: Number(partes.minute) };
}

const minutos = hhmm => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const tieneRelacion = (rels, s, rel, o) => rels.some(r => r.sujeto === s && r.relacion === rel && r.objeto === o);

export function decidir(sol, datos) {
  const { sujeto, objetivo: objetivoDirecto, rolNuevo, detalle } = sol;
  const fecha = sol.fecha ? new Date(sol.fecha) : new Date();
  const cadena = [];
  const base = { recursoId: sol.recursoId ?? null, fecha: fecha.toISOString() };
  const fin = (decision, regla, motivo, extra = {}) => ({ ...base, decision, regla, motivo, cadena, adicionales: [], ...extra });
  const politica = id => datos.politicas?.[id]?.activa !== false;

  // 1. Autenticación
  if (!sujeto) return fin("DENEGADO", "AUTH-01", "No existe una sesión válida: el recurso está protegido");
  cadena.push("AUTH ✓");

  // 2. Estado de la cuenta o del dispositivo (ABAC-03, siempre activa)
  if (!["activo", "habilitado"].includes(sujeto.estado))
    return fin("DENEGADO", "ABAC-03", `${sujeto.esDispositivo ? "El dispositivo" : "La cuenta"} ${sujeto.id} está deshabilitad${sujeto.esDispositivo ? "o" : "a"}`);
  cadena.push("ABAC-03 ✓ activo");

  // 3. Recurso y operación
  let recurso = null, permiso = sol.permiso, objetivo = objetivoDirecto;
  if (sol.recursoId !== undefined && sol.recursoId !== null) {
    recurso = buscarRecurso(String(sol.recursoId).trim().toUpperCase(), datos);
    if (!recurso) return fin("DENEGADO", "RES-404", `El recurso ${sol.recursoId} no existe. Conocer o adivinar un identificador no otorga acceso`);
    if (!operacionesDe(recurso).includes(sol.operacion))
      return fin("DENEGADO", "OP-400", `La operación "${sol.operacion}" no está definida para ${recurso.id}`);
    permiso = permisoPara(recurso, sol.operacion);
    if (recurso.tipo === "usuario") objetivo = recurso.usuario;
    if (recurso.tipo === "dispositivo" && sol.operacion === "operar" && recurso.estado !== "habilitado")
      return fin("DENEGADO", "DEV-01", `El dispositivo ${recurso.id} está deshabilitado y no puede operar`, { permiso });
    cadena.push(`RES ✓ ${recurso.id}`);
  }
  base.permiso = permiso;

  // Contexto (si no se envía, se asume la VLAN habitual del rol)
  const ctx = {
    vlanOrigen: Number(sol.contexto?.vlanOrigen ?? sujeto.vlan ?? VLAN_POR_ROL[sujeto.rol]),
    dispositivoConfiable: sol.contexto?.dispositivoConfiable ?? sujeto.confiable ?? true
  };
  // Al operar un dispositivo físico, la petición se origina en el lector del dispositivo.
  if (recurso?.tipo === "dispositivo" && permiso === "dispositivos:operar" && !sujeto.esDispositivo) ctx.vlanOrigen = recurso.vlan;

  // 4. Escalamiento de privilegios y auto-bloqueo
  if (permiso === "usuarios:asignar_rol") {
    if (objetivo?.id === sujeto.id) return fin("DENEGADO", "SEC-01", "Un usuario no puede modificar su propio rol (intento de escalamiento)");
    if (rolNuevo && (NIVEL_ROL[rolNuevo] ?? 99) > (NIVEL_ROL[sujeto.rol] ?? 0))
      return fin("DENEGADO", "SEC-01", `No puede asignar el rol ${nombreRol(rolNuevo)}, superior al suyo`);
  }
  if ((detalle === "desactivar" || permiso === "usuarios:eliminar") && objetivo?.id === sujeto.id)
    return fin("DENEGADO", "SEC-02", "Un usuario no puede desactivar ni eliminar su propia cuenta");
  cadena.push("SEC ✓");

  // 5. RBAC
  const entrada = permisoDe(sujeto.rol, permiso);
  if (!entrada) return fin("DENEGADO", "RBAC-00", `El rol ${nombreRol(sujeto.rol)} no tiene el permiso ${permiso}: no existe regla que lo autorice (denegar por defecto)`);
  cadena.push(entrada.tipo === "full" ? `RBAC ✓ ${permiso}` : `RBAC ◐ ${permiso} → ${entrada.condicion}`);
  let reglaDecisiva = entrada.tipo === "full" ? `RBAC-${sujeto.rol.toUpperCase()}` : entrada.condicion;
  let motivoPermitido = `El rol ${nombreRol(sujeto.rol)} tiene el permiso ${permiso}`;

  // 6. ReBAC y condiciones relacionales
  if (entrada.tipo === "cond") {
    const c = entrada.condicion, rels = datos.relations;
    let ok = true, motivo = "";
    if (c === "REBAC-01") {
      ok = !!recurso && tieneRelacion(rels, sujeto.id, "responsable_de", recurso.id);
      motivo = ok ? `Existe ⟨${sujeto.id}, responsable_de, ${recurso.id}⟩` : `No existe ⟨${sujeto.id}, responsable_de, ${recurso?.id ?? "?"}⟩: el recurso pertenece a otro responsable`;
    } else if (c === "REBAC-02") {
      ok = !!recurso && tieneRelacion(rels, sujeto.id, "asignado_a", recurso.id);
      motivo = ok ? `Existe ⟨${sujeto.id}, asignado_a, ${recurso.id}⟩` : `No existe ⟨${sujeto.id}, asignado_a, ${recurso?.id ?? "?"}⟩: el equipo está asignado a otro técnico`;
    } else if (c === "REBAC-03") {
      const grupos = rels.filter(r => r.sujeto === sujeto.id && r.relacion === "responsable_de").map(r => r.objeto);
      ok = !!objetivo && rels.some(r => r.sujeto === objetivo.id && r.relacion === "inscrito_en" && grupos.includes(r.objeto));
      motivo = ok ? `${objetivo.id} está inscrito en un grupo de ${sujeto.id}` : `No existe relación ⟨${objetivo?.id ?? "?"}, inscrito_en, grupo de ${sujeto.id}⟩`;
    } else if (c === "SELF") {
      ok = !!objetivo && objetivo.id === sujeto.id;
      motivo = ok ? "Consulta de su propio perfil" : "Solo puede consultar su propio perfil";
    } else if (c === "ESTADO") {
      ok = detalle === "cambiar_estado";
      motivo = ok ? "Cambio de estado operativo permitido al técnico" : "El técnico solo puede cambiar el estado operativo, no los permisos";
    }
    if (!ok) return fin("DENEGADO", c, motivo);
    if (motivo) { cadena.push(`${c} ✓`); motivoPermitido = motivo; }
  }

  // 7. ABAC (se evalúan todas; la primera que falla es la decisiva)
  const fallas = [];
  const esFisico = recurso && !["sistema", "usuario"].includes(recurso.tipo);
  if (esFisico && politica("ABAC-01") && sujeto.rol === "estudiante" && recurso.departamento !== sujeto.departamento)
    fallas.push(["ABAC-01", `El recurso pertenece a ${recurso.departamento} y el estudiante a ${sujeto.departamento}`]);
  const horario = datos.politicas?.["ABAC-02"]?.horarios?.[sujeto.rol];
  if (politica("ABAC-02") && horario && horario.permisos.includes(permiso)) {
    const { dia, h, m } = horaLocal(fecha, datos.politicas?.["ABAC-02"]?.zonaHoraria);
    const min = h * 60 + m;
    if (!horario.dias.includes(dia) || min < minutos(horario.inicio) || min >= minutos(horario.fin))
      fallas.push(["ABAC-02", `Fuera del horario autorizado (${DIAS[dia]} ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} hora del laboratorio; permitido ${horario.inicio}–${horario.fin})`]);
  }
  if (esFisico && politica("ABAC-04") && ctx.dispositivoConfiable === false && RESTRINGIDAS.includes(recurso.clasificacion))
    fallas.push(["ABAC-04", `Dispositivo no confiable intentando operar sobre un recurso ${recurso.clasificacion}`]);
  if (sujeto.esDispositivo && politica("ABAC-04") && sujeto.confiable === false)
    fallas.push(["ABAC-04", `El dispositivo ${sujeto.id} está marcado como no confiable`]);
  const rolesClas = datos.politicas?.["ABAC-05"]?.roles ?? ["estudiante", "profesor"];
  if (esFisico && politica("ABAC-05") && rolesClas.includes(sujeto.rol) && RESTRINGIDAS.includes(recurso.clasificacion))
    fallas.push(["ABAC-05", `Recurso ${recurso.clasificacion}: no disponible para el rol ${nombreRol(sujeto.rol)}`]);
  if (politica("ABAC-06") && PERMISOS_ADMIN.test(permiso) && ctx.vlanOrigen !== 10)
    fallas.push(["ABAC-06", `Operación administrativa solicitada desde VLAN ${ctx.vlanOrigen}; solo se acepta desde VLAN 10`]);
  if (recurso?.tipo === "dispositivo" && permiso === "dispositivos:operar" && !(recurso.rolesPermitidos ?? []).includes(sujeto.rol))
    fallas.push(["DEV-02", `El rol ${nombreRol(sujeto.rol)} no figura en los permisos asociados de ${recurso.id}`]);
  if (!fallas.length) cadena.push("ABAC ✓");

  // 8. ACL entre segmentos de red
  if (esFisico && recurso.vlan) {
    const acl = evaluarACL(ctx.vlanOrigen, recurso.vlan, datos.acl ?? []);
    if (!acl.permitido) fallas.push([acl.regla, acl.motivo]);
    else cadena.push(`${acl.regla} ✓ VLAN ${ctx.vlanOrigen}→${recurso.vlan}`);
  }

  if (fallas.length) {
    const [regla, motivo] = fallas[0];
    return fin("DENEGADO", regla, motivo, { adicionales: fallas.slice(1).map(([r, m]) => `${r}: ${m}`) });
  }
  if (reglaDecisiva.startsWith("ABAC-"))
    motivoPermitido = `${permiso} concedido al rol ${nombreRol(sujeto.rol)} y se cumple ${reglaDecisiva} (${datos.politicas?.[reglaDecisiva]?.nombre ?? "condición"})`;
  return fin("PERMITIDO", reglaDecisiva, motivoPermitido);
}
