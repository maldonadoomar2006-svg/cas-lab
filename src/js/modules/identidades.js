/**
 * identidades.js — Módulo de identidades (RF01, RF02).
 * TODA operación pasa por el motor de autorización antes de ejecutarse,
 * aunque la interfaz haya ocultado el botón: ocultar no sustituye la validación.
 */
import { getEstado, mutar, buscarUsuario } from "../core/store.js";
import { evaluar, evaluarYRegistrar } from "../core/engine.js";
import { salAleatoria, hashPassword } from "../core/crypto.js";
import { ROLES } from "../core/rbac.js";
import { DEPARTAMENTOS } from "../data/seed.js";
import { registrar } from "../core/audit.js";

const RE_NOMBRE = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' ]{3,60}$/;
const RE_USUARIO = /^[a-z0-9._]{3,30}$/;

/** Validación de entradas (requerimiento de seguridad: validación de entradas). */
export function validarUsuario({ nombre, usuario, rol, departamento }, idExcluir = null) {
  const errores = [];
  if (!RE_NOMBRE.test(nombre ?? "")) errores.push("Nombre: 3 a 60 letras y espacios.");
  if (usuario !== undefined) {
    if (!RE_USUARIO.test(usuario)) errores.push("Usuario: 3 a 30 caracteres (a-z, 0-9, punto o guion bajo).");
    else if (getEstado().users.some(u => u.usuario === usuario && u.id !== idExcluir)) errores.push("El nombre de usuario ya existe.");
  }
  if (rol !== undefined && !ROLES[rol]) errores.push("Rol inválido.");
  if (!DEPARTAMENTOS.includes(departamento)) errores.push("Departamento inválido.");
  return errores;
}

function siguienteId() {
  const max = Math.max(0, ...getEstado().users.map(u => Number(u.id.slice(2))));
  return "U-" + String(max + 1).padStart(3, "0");
}

/** Lista solo los usuarios que el actor puede consultar (evaluación por cada fila, sin registrar). */
export function usuariosVisibles(actor) {
  return getEstado().users.filter(u =>
    evaluar({ sujeto: actor, permiso: "usuarios:consultar", objetivo: u }).decision === "PERMITIDO");
}

/** Registro único en auditoría al abrir la vista. */
export async function registrarConsulta(actor) {
  const permitido = usuariosVisibles(actor).length > 0;
  await registrar({
    tipo: "ACCESO", actor, recurso: "MOD-USUARIOS", operacion: "usuarios:consultar",
    resultado: permitido ? "PERMITIDO" : "DENEGADO",
    regla: permitido ? "RBAC/REBAC" : "RBAC-00",
    motivo: permitido ? `Consulta de ${usuariosVisibles(actor).length} identidad(es) visibles` : "El rol no puede consultar usuarios"
  });
}

export async function registrarUsuario(actor, datos) {
  const r = await evaluarYRegistrar({ sujeto: actor, permiso: "usuarios:crear" }, { tipo: "USUARIO", recurso: "MOD-USUARIOS", operacion: "usuarios:crear", soloDenegados: true });
  if (r.decision !== "PERMITIDO") return { r };
  const errores = validarUsuario(datos);
  if (errores.length) return { r, errores };
  const salt = salAleatoria();
  const nuevo = {
    id: siguienteId(), nombre: datos.nombre.trim(), usuario: datos.usuario, rol: datos.rol,
    departamento: datos.departamento, estado: "activo",
    fechaRegistro: new Date().toISOString().slice(0, 10),
    salt, passwordHash: await hashPassword(salt, "Lab2026!") // contraseña temporal de demo
  };
  mutar(s => s.users.push(nuevo));
  await registrar({ tipo: "USUARIO", actor, recurso: nuevo.id, operacion: "usuarios:crear", resultado: "PERMITIDO", regla: r.regla, motivo: `Alta de ${nuevo.nombre} con rol ${ROLES[nuevo.rol].nombre}` });
  return { r, usuario: nuevo };
}

export async function modificarUsuario(actor, id, cambios) {
  const objetivo = buscarUsuario(id);
  if (!objetivo) return { r: { decision: "DENEGADO", regla: "RES-404", motivo: "Usuario inexistente" } };
  const r = await evaluarYRegistrar({ sujeto: actor, permiso: "usuarios:modificar", objetivo }, { tipo: "USUARIO", soloDenegados: true });
  if (r.decision !== "PERMITIDO") return { r };
  const errores = validarUsuario({ nombre: cambios.nombre, departamento: cambios.departamento });
  if (errores.length) return { r, errores };
  const antes = `${objetivo.nombre} / ${objetivo.departamento}`;
  mutar(s => Object.assign(s.users.find(u => u.id === id), { nombre: cambios.nombre.trim(), departamento: cambios.departamento }));
  await registrar({ tipo: "USUARIO", actor, recurso: id, operacion: "usuarios:modificar", resultado: "PERMITIDO", regla: r.regla, motivo: `Antes: ${antes} → Después: ${cambios.nombre.trim()} / ${cambios.departamento}` });
  return { r };
}

export async function cambiarEstado(actor, id) {
  const objetivo = buscarUsuario(id);
  if (!objetivo) return { r: { decision: "DENEGADO", regla: "RES-404", motivo: "Usuario inexistente" } };
  const operacion = objetivo.estado === "activo" ? "desactivar" : "activar";
  const r = await evaluarYRegistrar({ sujeto: actor, permiso: "usuarios:modificar", objetivo, detalle: operacion }, { tipo: "USUARIO", operacion: `usuarios:${operacion}` });
  if (r.decision !== "PERMITIDO") return { r };
  mutar(s => { s.users.find(u => u.id === id).estado = operacion === "activar" ? "activo" : "deshabilitado"; });
  return { r };
}

export async function asignarRol(actor, id, rolNuevo) {
  const objetivo = buscarUsuario(id);
  if (!objetivo) return { r: { decision: "DENEGADO", regla: "RES-404", motivo: "Usuario inexistente" } };
  if (!ROLES[rolNuevo]) return { r: { decision: "DENEGADO", regla: "VAL-01", motivo: "Rol inválido" } };
  const r = await evaluarYRegistrar({ sujeto: actor, permiso: "usuarios:asignar_rol", objetivo, rolNuevo }, { tipo: "ROL", operacion: `usuarios:asignar_rol → ${rolNuevo}`, soloDenegados: true });
  if (r.decision !== "PERMITIDO") return { r };
  const anterior = objetivo.rol;
  mutar(s => { s.users.find(u => u.id === id).rol = rolNuevo; });
  await registrar({ tipo: "ROL", actor, recurso: id, operacion: "modificacion_rol", resultado: "PERMITIDO", regla: r.regla, motivo: `Rol ${ROLES[anterior].nombre} → ${ROLES[rolNuevo].nombre}` });
  return { r };
}

export async function eliminarUsuario(actor, id) {
  const objetivo = buscarUsuario(id);
  if (!objetivo) return { r: { decision: "DENEGADO", regla: "RES-404", motivo: "Usuario inexistente" } };
  const r = await evaluarYRegistrar({ sujeto: actor, permiso: "usuarios:eliminar", objetivo }, { tipo: "USUARIO" });
  if (r.decision !== "PERMITIDO") return { r };
  mutar(s => {
    s.users = s.users.filter(u => u.id !== id);
    s.relations = s.relations.filter(rel => rel.sujeto !== id);
  });
  return { r };
}
