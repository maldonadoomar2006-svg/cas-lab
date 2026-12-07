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
├── api/                      ← Azure Functions administradas (Parte 4)
├── docs/                     ← arquitectura y diagramas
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

## Seguridad del repositorio
No se incluyen contraseñas reales, tokens, claves ni archivos `.env` (ver `.gitignore`).
El token de despliegue de Azure vive en **GitHub Secrets**, nunca en el código.
