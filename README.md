# CAS-Lab · Plataforma de control de acceso para laboratorio universitario

Prototipo académico del **Proyecto Final de Control de Acceso (FCC BUAP, 2026)**.
Combina **RBAC + ABAC + ReBAC**, simula segmentación de red (VLAN 10–50) con ACL y dispositivos IoT,
registra auditoría encadenada con SHA-256 y se despliega en **Azure Static Web Apps (plan Free)**.

> ⚠️ **Simulación académica.** Todos los usuarios y datos son ficticios. Los datos que se guardan en
> `localStorage` y las validaciones del navegador no son un control de seguridad suficiente para
> recursos reales; la decisión también se valida en la API del servidor (`/api/authorize`, Parte 4).

## Estructura
```
cas-lab/
├── src/                      ← app_location de Azure Static Web Apps
│   ├── index.html
│   ├── staticwebapp.config.json   (rutas y cabeceras de seguridad: CSP, X-Frame-Options…)
│   ├── css/styles.css             (sistema visual)
│   └── js/
│       ├── app.js                 (arranque, sesión y enrutamiento)
│       ├── core/                  (rbac, engine, audit, session, store, crypto)
│       ├── modules/               (lógica de negocio: identidades…)
│       ├── data/seed.js           (datos semilla ficticios)
│       ├── ui/dom.js              (utilidades de interfaz, sin innerHTML)
│       └── views/                 (8 vistas)
├── api/                      ← Azure Functions administradas: POST /api/authorize
│   └── src/shared/           (copia del motor; actualizar con: node scripts/sync-api.mjs)
├── scripts/sync-api.mjs      ← sincroniza motor, RBAC y datos semilla con la API
├── docs/                     ← ARQUITECTURA.md y diagramas
└── tests/                    ← casos de prueba P01–P15 (Parte 10)
```

## Ejecución local
Requiere un servidor HTTP (los módulos ES no funcionan con `file://`).
```bash
cd src
python3 -m http.server 8080
# Abrir http://localhost:8080
```
Alternativa: extensión **Live Server** de VS Code sobre `src/index.html`.

## Cuentas de demostración (ficticias)
Contraseña común de demostración: `Lab2026!` (solo se almacena su hash SHA-256 con sal).

| Usuario | Rol | Nota |
|---|---|---|
| ana.ruiz | Administrador | |
| carlos.mendez | Profesor | Responsable de Redes-A |
| laura.soto | Profesor | Responsable de SO-B |
| jorge.paz | Técnico | Asignado a PC-12 |
| elena.vega | Técnico | Asignada a PC-27 |
| diego.lara | Estudiante | Computación, inscrito en Redes-A |
| sofia.nunez | Estudiante | Electrónica |
| marta.gil | Auditor | |
| raul.campos | Estudiante | **Cuenta deshabilitada** (P07) |

## Motor de autorización
`src/js/core/policy-engine.js` es un módulo **puro** (sin DOM ni almacenamiento) que se ejecuta igual
en el navegador y en Azure Functions. Orden de evaluación:
AUTH → estado de cuenta (ABAC-03) → existencia del recurso (RES-404) → escalamiento (SEC-01/02)
→ RBAC (denegar por defecto, RBAC-00) → ReBAC → ABAC → ACL. Estrategia de denegación prioritaria.

## Pruebas
Los casos P01–P15, las pruebas negativas N01–N10 y las condiciones de red C1–C5 se ejecutan desde el
**Panel principal** (perfil Administrador o Auditor) y quedan registrados en auditoría. El motor también
puede probarse sin navegador:
```bash
node tests/motor.test.mjs
```
Ver `tests/PLAN_DE_PRUEBAS.md` (incluye las pruebas IoT y manuales).

## Despliegue en Azure Static Web Apps (plan Free)
1. Portal de Azure → **Crear un recurso** → **Static Web App**.
2. Plan: **Free**. Origen: **GitHub** → este repositorio, rama `main`.
3. Detalles de compilación: preajuste **Custom** · App location: `/src` · Api location: `api` · Output location: *(vacío)*.
4. Azure agrega el flujo de GitHub Actions al repositorio y publica la aplicación en una URL `*.azurestaticapps.net`.

URL pública: `[pegar aquí la URL de Azure]`

## Seguridad del repositorio
No se incluyen contraseñas reales, tokens, claves ni archivos `.env` (ver `.gitignore`).
El token de despliegue de Azure vive en **GitHub Secrets**, nunca en el código.
