/**
 * app.js — Punto de entrada: carga el estado, controla la sesión y el enrutamiento por hash.
 * Cada vista recibe { actor } y es responsable de pedir autorización al motor.
 */
import { cargar } from "./core/store.js";
import { usuarioActual, cerrarSesion } from "./core/session.js";
import { permisoDe, ROLES } from "./core/rbac.js";
import { el, icono, limpiar } from "./ui/dom.js";
import { renderLogin } from "./views/login.js";
import { renderUsuarios } from "./views/usuarios.js";
import { renderRecursos } from "./views/recursos.js";
import { renderSolicitudes } from "./views/solicitudes.js";
import { renderPoliticas } from "./views/politicas.js";
import { renderDispositivos } from "./views/dispositivos.js";
import { renderRed } from "./views/red.js";
import { renderAuditoria } from "./views/auditoria.js";
import { renderPanel } from "./views/panel.js";
import { principalPlataforma, enmascarar, nombreProveedor } from "./core/plataforma.js";

const VISTAS = [
  { id: "panel",        titulo: "Panel principal", icono: "panel",        render: renderPanel },
  { id: "usuarios",     titulo: "Usuarios",        icono: "usuarios",     render: renderUsuarios, permiso: "usuarios:consultar" },
  { id: "recursos",     titulo: "Recursos",        icono: "recursos",     render: renderRecursos, permiso: "recursos:consultar" },
  { id: "politicas",    titulo: "Políticas",       icono: "politicas",    render: renderPoliticas, permiso: "politicas:consultar" },
  { id: "solicitudes",  titulo: "Solicitudes",     icono: "solicitudes",  render: renderSolicitudes },
  { id: "auditoria",    titulo: "Auditoría",       icono: "auditoria",    render: renderAuditoria, permiso: "auditoria:consultar" },
  { id: "red",          titulo: "Red",             icono: "red",          render: renderRed },
  { id: "dispositivos", titulo: "Dispositivos",    icono: "dispositivos", render: renderDispositivos }
];

const raiz = document.getElementById("raiz");
const iniciales = n => n.split(" ").map(p => p[0]).slice(0, 2).join("").toUpperCase();

function sidebar(actor, activa) {
  const nav = el("nav", { class: "nav", "aria-label": "Navegación principal" },
    VISTAS.map(v => {
      // Ocultación/atenuación de presentación: NO es el control de seguridad (lo es el motor).
      const sinPermiso = v.permiso && !permisoDe(actor.rol, v.permiso);
      return el("a", { href: `#/${v.id}`, class: [v.id === activa ? "activo" : "", sinPermiso ? "bloqueado" : ""].join(" "), title: sinPermiso ? "Su rol no tiene acceso a esta vista" : null },
        el("span", { class: "ico" }, icono(sinPermiso ? "candado" : v.icono)), v.titulo);
    }));
  return el("aside", { class: "sidebar" },
    el("div", { class: "brand" }, el("span", { class: "logo" }, icono("candado", 18)), "CAS-Lab"),
    el("div", { class: "perfil" },
      el("div", { class: "avatar" }, iniciales(actor.nombre)),
      el("strong", {}, actor.nombre),
      el("span", { class: "tag rol" }, ROLES[actor.rol].nombre),
      el("span", { class: "muted mono" }, `${actor.id} · ${actor.departamento}`)),
    nav,
    estadoPlataforma(),
    el("button", { class: "btn salir", onclick: async () => { await cerrarSesion(); location.hash = "#/login"; render(); } }, icono("salir"), "Cerrar sesión"));
}

function estadoPlataforma() {
  const n = el("div", { class: "plataforma muted" }, "Plataforma: comprobando…");
  principalPlataforma().then(p => {
    n.textContent = !p.disponible ? "Plataforma: ejecución local (sin /.auth)"
      : p.autenticado ? `Plataforma: ✓ ${enmascarar(p.principal.userDetails)} · ${nombreProveedor(p.principal.identityProvider)}`
      : "Plataforma: sin sesión (API protegida → 401)";
  });
  return n;
}

async function render() {
  limpiar(raiz);
  const actor = usuarioActual();
  if (!actor || actor.estado !== "activo") return renderLogin(raiz, () => { location.hash = "#/panel"; render(); });
  const [id = "panel", param = null] = location.hash.replace("#/", "").split("/").map(decodeURIComponent);
  const vista = VISTAS.find(v => v.id === (id || "panel")) ?? VISTAS[0];
  const main = el("main", { class: "main", id: "contenido" });
  raiz.append(el("div", { class: "app" }, sidebar(actor, vista.id), main));
  await vista.render(main, { actor, param, refrescar: render });
}

cargar();
window.addEventListener("hashchange", render);
render();
