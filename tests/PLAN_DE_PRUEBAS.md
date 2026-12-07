# Plan de pruebas — CAS-Lab

| Conjunto | Cantidad | Dónde se ejecuta |
|---|---|---|
| Casos mínimos P01–P15 | 15 | Panel principal / Solicitudes · `node tests/motor.test.mjs` |
| Pruebas negativas N01–N10 | 10 | Panel principal · `node tests/motor.test.mjs` |
| Condiciones de red C1–C5 | 5 | Panel principal / Red |
| Pruebas IoT IOT-1–IOT-5 | 5 | Dispositivos (perfil Administrador) |
| Pruebas manuales M01–M05 | 5 | Navegador y entorno desplegado |

Las definiciones están en `src/js/data/casos-prueba.js`, `src/js/modules/red.js` y `src/js/modules/dispositivos.js`.
Fechas fijas: lunes 07-dic-2026 10:00 (en horario) y sábado 12-dic-2026 22:00 (fuera de horario).

## Pruebas manuales
| ID | Escenario | Pasos | Resultado esperado |
|---|---|---|---|
| M01 | Manipulación de localStorage para elevar el rol | DevTools → `caslab:estado:v1` → rol de U-006 = admin → solicitar R-SRV-ADM en Azure | El cliente se engaña; el servidor responde DENEGADO |
| M02 | Acceso directo por URL | Como U-006 abrir `#/recursos/R-SRV-ADM` | DENEGADO (ABAC-01) y evento registrado |
| M03 | API sin sesión de plataforma | En Azure, sin iniciar sesión, evaluar una solicitud | 401 · AUTH-01 |
| M04 | XSS en formularios | Registrar usuario con nombre `<script>alert(1)</script>` | Rechazado por validación |
| M05 | Alteración de auditoría | Editar un evento en DevTools → Verificar integridad | ALTERACIÓN DETECTADA |
