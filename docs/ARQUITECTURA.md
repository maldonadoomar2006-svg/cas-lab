# Arquitectura de CAS-Lab

![Arquitectura](Figura1_Arquitectura.png)

## Componentes
| # | Componente | Archivos principales | Responsabilidad |
|---|---|---|---|
| 1 | Interfaz de usuario (PEP de presentación) | `src/index.html`, `src/css/styles.css`, `src/js/views/*` | 8 vistas: Panel, Usuarios, Recursos, Políticas, Solicitudes, Auditoría, Red, Dispositivos |
| 2 | Módulo de identidades | `src/js/modules/identidades.js`, `src/js/core/session.js` | Alta, consulta, modificación, estado y roles; inicio de sesión con hash + sal |
| 3 | Motor de autorización (PDP) | `src/js/core/policy-engine.js` (puro), `src/js/core/engine.js` | RBAC + ABAC + ReBAC + ACL, denegación prioritaria y por defecto |
| 4 | Módulo de recursos | `src/js/modules/recursos.js` | Registro y modificación de recursos protegidos |
| 5 | Módulo de auditoría | `src/js/core/audit.js` | Registro append-only encadenado con SHA-256, verificación y exportación |
| 6 | Red e IoT (simulados) | `src/js/modules/red.js`, `src/js/modules/dispositivos.js` | VLAN 10–50, ACL, cerradura, sensor y monitoreo |
| 7 | Despliegue | `src/staticwebapp.config.json`, `api/`, GitHub Actions | Azure Static Web Apps (Free) + API administrada `/api/authorize` |

## Orden de evaluación del motor
`AUTH-01 → ABAC-03 → RES-404/OP-400 → SEC-01/02 → RBAC (RBAC-00) → ReBAC → ABAC → ACL`

![Algoritmo de decisión](Figura2_Algoritmo_Decision.png)

## Autenticación
Capa 1: Azure Static Web Apps con Microsoft Entra ID / GitHub (`/.auth`). `/api/*` exige el rol `authenticated`.
Capa 2: identidades ficticias de la aplicación (U-001…U-009) usadas por el motor.

![Flujo de autenticación](Figura23_Flujo_Autenticacion.png)

## Red
![Segmentación](Figura34_Segmentacion_Red.png)

## Qué es real y qué es simulación académica
| Control | Estado |
|---|---|
| Motor de autorización en el servidor (`/api/authorize`) con datos del servidor | Implementado |
| Autenticación de plataforma (Entra ID / GitHub) y 401 sin sesión | Implementado (Azure) |
| Ocultación de controles en la interfaz | Solo presentación; el motor valida siempre |
| Persistencia de usuarios, políticas y auditoría en `localStorage` | Simulación académica |
| Red, ACL y dispositivos IoT | Simulación académica |
| MFA | Configurado en el IdP (Security Defaults); documentado |
