/**
 * casos-prueba.js — Casos de prueba mínimos P01–P15 (Cuadro 2 del documento del proyecto).
 * Fechas fijas para que el resultado sea reproducible:
 *   lunes 07-dic-2026 10:00 (dentro de horario) · sábado 12-dic-2026 22:00 (fuera de horario).
 */
const LUNES = "2026-12-07T10:00:00-06:00";
const SABADO_NOCHE = "2026-12-12T22:00:00-06:00";

export const CASOS = [
  { id: "P01", escenario: "Estudiante consulta recurso permitido", sujeto: "U-006", recurso: "R-LAB-01", operacion: "consultar", fecha: LUNES, esperado: "PERMITIDO" },
  { id: "P02", escenario: "Estudiante modifica políticas", sujeto: "U-006", recurso: "SYS-POLICIES", operacion: "modificar", fecha: LUNES, esperado: "DENEGADO" },
  { id: "P03", escenario: "Técnico modifica equipo asignado", sujeto: "U-004", recurso: "R-PC-12", operacion: "modificar", fecha: LUNES, esperado: "PERMITIDO" },
  { id: "P04", escenario: "Técnico modifica equipo ajeno", sujeto: "U-004", recurso: "R-PC-27", operacion: "modificar", fecha: LUNES, esperado: "DENEGADO" },
  { id: "P05", escenario: "Auditor consulta registros", sujeto: "U-008", recurso: "SYS-AUDIT", operacion: "consultar", fecha: LUNES, esperado: "PERMITIDO" },
  { id: "P06", escenario: "Auditor elimina registros", sujeto: "U-008", recurso: "SYS-AUDIT", operacion: "eliminar", fecha: LUNES, esperado: "DENEGADO" },
  { id: "P07", escenario: "Usuario deshabilitado solicita acceso", sujeto: "U-009", recurso: "R-LAB-01", operacion: "usar", fecha: LUNES, esperado: "DENEGADO" },
  { id: "P08", escenario: "Estudiante accede a VLAN administrativa", sujeto: "U-006", recurso: "R-SRV-ADM", operacion: "usar", fecha: LUNES, esperado: "DENEGADO" },
  { id: "P09", escenario: "Dispositivo IoT realiza operación autorizada", sujeto: "D-SENS-01", recurso: "R-SRV-IOT", operacion: "usar", fecha: LUNES, esperado: "PERMITIDO" },
  { id: "P10", escenario: "Dispositivo IoT intenta acceder a administración", sujeto: "D-SENS-01", recurso: "R-SRV-ADM", operacion: "usar", fecha: LUNES, esperado: "DENEGADO" },
  { id: "P11", escenario: "Usuario sin sesión solicita un recurso protegido", sujeto: null, recurso: "R-LAB-01", operacion: "consultar", fecha: LUNES, esperado: "DENEGADO" },
  { id: "P12", escenario: "Profesor accede a recurso de otro grupo", sujeto: "U-002", recurso: "R-GRP-SO-B", operacion: "modificar", fecha: LUNES, esperado: "DENEGADO", nota: "Según política ReBAC" },
  { id: "P13", escenario: "Usuario accede fuera del horario permitido", sujeto: "U-004", recurso: "R-PC-12", operacion: "modificar", fecha: SABADO_NOCHE, esperado: "DENEGADO" },
  { id: "P14", escenario: "Usuario intenta escalar privilegios", sujeto: "U-006", recurso: "U-006", operacion: "asignar_rol", rolNuevo: "admin", fecha: LUNES, esperado: "DENEGADO" },
  { id: "P15", escenario: "Usuario consulta un recurso inexistente", sujeto: "U-006", recurso: "R-XYZ-99", operacion: "consultar", fecha: LUNES, esperado: "DENEGADO" }
];

/** Pruebas negativas automáticas: perfiles sin privilegios contra funciones administrativas. */
export const NEGATIVOS = [
  { id: "N01", escenario: "Estudiante intenta registrar un usuario", sujeto: "U-006", permiso: "usuarios:crear", fecha: LUNES, esperado: "DENEGADO" },
  { id: "N02", escenario: "Profesor intenta modificar políticas", sujeto: "U-002", recurso: "SYS-POLICIES", operacion: "modificar", fecha: LUNES, esperado: "DENEGADO" },
  { id: "N03", escenario: "Técnico intenta consultar el directorio de usuarios", sujeto: "U-004", permiso: "usuarios:consultar", fecha: LUNES, esperado: "DENEGADO" },
  { id: "N04", escenario: "Estudiante intenta exportar la auditoría", sujeto: "U-006", recurso: "SYS-AUDIT", operacion: "exportar", fecha: LUNES, esperado: "DENEGADO" },
  { id: "N05", escenario: "Técnico intenta modificar los permisos de un dispositivo", sujeto: "U-004", recurso: "D-LOCK-01", operacion: "administrar", detalle: "modificar_permisos", fecha: LUNES, esperado: "DENEGADO" },
  { id: "N06", escenario: "Administrador intenta cambiar su propio rol", sujeto: "U-001", recurso: "U-001", operacion: "asignar_rol", rolNuevo: "estudiante", fecha: LUNES, esperado: "DENEGADO" },
  { id: "N07", escenario: "Profesor intenta asignar el rol Administrador a un estudiante", sujeto: "U-002", recurso: "U-006", operacion: "asignar_rol", rolNuevo: "admin", fecha: LUNES, esperado: "DENEGADO" },
  { id: "N08", escenario: "Administrador intenta una operación administrativa desde la VLAN 30", sujeto: "U-001", recurso: "U-006", operacion: "modificar", contexto: { vlanOrigen: 30 }, fecha: LUNES, esperado: "DENEGADO" },
  { id: "N09", escenario: "Administrador con dispositivo no confiable usa un recurso restringido", sujeto: "U-001", recurso: "R-SRV-ADM", operacion: "usar", contexto: { dispositivoConfiable: false }, fecha: LUNES, esperado: "DENEGADO" },
  { id: "N10", escenario: "Estudiante de otro departamento intenta abrir la cerradura del Lab 1", sujeto: "U-007", recurso: "D-LOCK-01", operacion: "operar", fecha: LUNES, esperado: "DENEGADO" }
];

/** Pruebas manuales (se ejecutan con el navegador o tras el despliegue). */
export const MANUALES = [
  { id: "M01", escenario: "Manipulación de localStorage para elevar el rol de un estudiante", pasos: "DevTools → caslab:estado:v1 → cambiar el rol de U-006 a admin → solicitar R-SRV-ADM en Azure", esperado: "Cliente engañado; servidor DENEGADO (no confía en el cliente)" },
  { id: "M02", escenario: "Acceso directo por URL a un recurso restringido", pasos: "Como U-006 abrir #/recursos/R-SRV-ADM", esperado: "DENEGADO (ABAC-01) y evento registrado" },
  { id: "M03", escenario: "Petición a /api/authorize sin sesión de plataforma", pasos: "En Azure, sin iniciar sesión con Entra ID, evaluar una solicitud", esperado: "401 · AUTH-01" },
  { id: "M04", escenario: "Inyección de código en formularios (XSS)", pasos: "Registrar un usuario con nombre <script>alert(1)</script>", esperado: "Rechazado por validación; nunca se ejecuta" },
  { id: "M05", escenario: "Alteración del registro de auditoría", pasos: "DevTools → editar un evento → Verificar integridad", esperado: "ALTERACIÓN DETECTADA en el evento editado" }
];
