/**
 * rbac.js — Modelo RBAC de CAS-Lab (Tabla VII del reporte).
 * Cada permiso tiene la forma "recurso:operación".
 *   "full" → concedido
 *   "cond" → concedido solo si se cumple la condición indicada (ABAC/ReBAC)
 *   ausente → denegado (denegar por defecto)
 */

export const ROLES = {
  admin:      { nombre: "Administrador", descripcion: "Gestiona usuarios, roles, recursos, políticas y dispositivos." },
  profesor:   { nombre: "Profesor",      descripcion: "Consulta recursos académicos y administra los de sus grupos." },
  tecnico:    { nombre: "Técnico",       descripcion: "Mantenimiento de los equipos que tiene asignados." },
  estudiante: { nombre: "Estudiante",    descripcion: "Usa los recursos autorizados de su departamento." },
  auditor:    { nombre: "Auditor",       descripcion: "Consulta registros y decisiones sin modificarlos." }
};

export const PERMISOS = {
  "usuarios:consultar":        "Consultar usuarios",
  "usuarios:crear":            "Crear usuarios",
  "usuarios:modificar":        "Modificar usuarios",
  "usuarios:eliminar":         "Eliminar usuarios",
  "usuarios:asignar_rol":      "Asignar roles",
  "recursos:crear":            "Registrar recursos",
  "recursos:consultar":        "Consultar recursos",
  "recursos:usar":             "Usar recurso",
  "recursos:modificar":        "Modificar recursos",
  "solicitudes:autorizar":     "Autorizar solicitudes",
  "auditoria:consultar":       "Consultar auditoría",
  "auditoria:exportar":        "Exportar auditoría",
  "politicas:consultar":       "Consultar políticas",
  "politicas:modificar":       "Modificar políticas",
  "dispositivos:operar":       "Operar dispositivos (abrir/activar)",
  "dispositivos:administrar":  "Administrar dispositivos"
};

const full = { tipo: "full" };
const cond = (condicion, descripcion) => ({ tipo: "cond", condicion, descripcion });

export const MATRIZ = {
  admin: {
    "usuarios:consultar": full, "usuarios:crear": full, "usuarios:modificar": full,
    "usuarios:eliminar": full, "usuarios:asignar_rol": full,
    "recursos:crear": full, "recursos:consultar": full, "recursos:usar": full, "recursos:modificar": full,
    "solicitudes:autorizar": full, "auditoria:consultar": full, "auditoria:exportar": full,
    "politicas:consultar": full, "politicas:modificar": full,
    "dispositivos:operar": full, "dispositivos:administrar": full
  },
  profesor: {
    "usuarios:consultar": cond("REBAC-03", "Solo estudiantes inscritos en sus grupos"),
    "recursos:consultar": full,
    "recursos:usar": cond("ABAC-02", "Dentro del horario permitido"),
    "recursos:modificar": cond("REBAC-01", "Solo recursos de los grupos de los que es responsable"),
    "solicitudes:autorizar": cond("REBAC-01", "Solo sobre recursos de sus grupos"),
    "politicas:consultar": full,
    "dispositivos:operar": cond("ABAC-02", "Dentro del horario permitido")
  },
  tecnico: {
    "recursos:consultar": full,
    "recursos:usar": cond("ABAC-02", "Dentro de su horario"),
    "recursos:modificar": cond("REBAC-02", "Solo equipos asignados y dentro de su horario"),
    "dispositivos:operar": cond("ABAC-02", "Dentro de su horario"),
    "dispositivos:administrar": cond("ESTADO", "Solo cambiar estado operativo (mantenimiento)")
  },
  estudiante: {
    "usuarios:consultar": cond("SELF", "Solo su propio perfil"),
    "recursos:consultar": cond("ABAC-01", "Solo recursos de su departamento"),
    "recursos:usar": cond("ABAC-01", "Recursos de su departamento, en horario de laboratorio"),
    "dispositivos:operar": cond("ABAC-01", "Dispositivos de su departamento, en horario")
  },
  // Rol técnico para dispositivos IoT que actúan como sujetos (P09, P10). No es asignable a personas.
  iot: {
    "recursos:usar": cond("ABAC-04", "Solo si el dispositivo es confiable y está habilitado")
  },
  auditor: {
    "usuarios:consultar": full,
    "recursos:consultar": full,
    "auditoria:consultar": full,
    "auditoria:exportar": full,
    "politicas:consultar": full
  }
};

export const nombreRol = rol => rol === "iot" ? "Dispositivo IoT" : (ROLES[rol]?.nombre ?? rol);

/** Devuelve la entrada de la matriz o null (denegado por defecto). */
export function permisoDe(rol, permiso) {
  return MATRIZ[rol]?.[permiso] ?? null;
}

/** Jerarquía usada para detectar escalamiento (SEC-01). */
export const NIVEL_ROL = { estudiante: 1, auditor: 2, tecnico: 2, profesor: 3, admin: 4 };
