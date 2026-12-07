/** login.js — Pantalla de identificación (cuentas ficticias de demostración). */
import { el, icono } from "../ui/dom.js";
import { iniciarSesion } from "../core/session.js";
import { getEstado } from "../core/store.js";
import { ROLES } from "../core/rbac.js";
import { principalPlataforma, LOGIN, LOGOUT, enmascarar, nombreProveedor } from "../core/plataforma.js";

export function renderLogin(raiz, alEntrar) {
  const usuario = el("input", { id: "usuario", name: "usuario", autocomplete: "username", required: true, placeholder: "ej. ana.ruiz" });
  const password = el("input", { id: "password", name: "password", type: "password", autocomplete: "current-password", required: true });
  const error = el("p", { class: "errores", role: "alert", hidden: true });

  const form = el("form", { class: "form", onsubmit: async e => {
    e.preventDefault();
    const r = await iniciarSesion(usuario.value, password.value);
    if (r.ok) alEntrar(); else { error.textContent = r.mensaje; error.hidden = false; }
  } },
    el("label", { for: "usuario" }, "Usuario", usuario),
    el("label", { for: "password" }, "Contraseña", password),
    error,
    el("button", { class: "btn primario", type: "submit" }, "Iniciar sesión"));

  // Autenticación de plataforma (Azure Static Web Apps): se completa de forma asíncrona.
  const tarjetaPlataforma = el("div", { class: "card sec mt" }, el("h3", {}, "1 · Autenticación de plataforma"), el("p", { class: "muted" }, "Comprobando sesión…"));
  principalPlataforma().then(p => {
    while (tarjetaPlataforma.childNodes.length > 1) tarjetaPlataforma.lastChild.remove();
    if (!p.disponible) {
      tarjetaPlataforma.append(el("p", { class: "muted" }, p.local
        ? "Disponible solo en Azure Static Web Apps. En ejecución local se usa únicamente la identificación de demostración."
        : "No fue posible consultar /.auth/me."));
    } else if (p.autenticado) {
      tarjetaPlataforma.append(
        el("p", {}, el("span", { class: "pill activo" }, "✓ Autenticado"), " ", `${enmascarar(p.principal.userDetails)} · ${nombreProveedor(p.principal.identityProvider)}`),
        el("p", { class: "muted" }, "Su identidad de plataforma permite usar la verificación en servidor (/api/authorize)."),
        el("a", { class: "btn mini", href: LOGOUT }, "Cerrar sesión de plataforma"));
    } else {
      tarjetaPlataforma.append(
        el("p", {}, el("span", { class: "pill deshabilitado" }, "Sin sesión de plataforma"), " Usuario no autenticado"),
        el("div", { class: "filtros" },
          el("a", { class: "btn primario", href: LOGIN.aad }, "Iniciar con Microsoft (Entra ID)"),
          el("a", { class: "btn", href: LOGIN.github }, "Iniciar con GitHub")),
        el("p", { class: "muted" }, "Sin esta sesión, el servidor rechaza las peticiones a /api/* con 401."));
    }
  });

  const demo = el("div", { class: "demo-lista" },
    getEstado().users.map(u => el("button", { class: "btn", type: "button", onclick: () => { usuario.value = u.usuario; password.focus(); } },
      el("span", {}, u.nombre, " ", el("span", { class: "muted" }, `· ${u.usuario}`)),
      el("span", { class: u.estado === "activo" ? "tag rol" : "pill deshabilitado" }, u.estado === "activo" ? ROLES[u.rol].nombre : "Deshabilitado"))));

  raiz.append(el("div", { class: "login" }, el("div", { class: "card" },
    el("div", {},
      el("div", { class: "brand" }, el("span", { class: "logo" }, icono("candado")), "CAS-Lab"),
      el("h1", {}, "Control de acceso del laboratorio"),
      el("p", { class: "muted" }, "Plataforma académica RBAC + ABAC + ReBAC · FCC BUAP"),
      tarjetaPlataforma,
      el("br"), el("h3", {}, "2 · Identidad de la aplicación (cuentas ficticias)"), el("br"), form),
    el("div", {},
      el("h2", {}, "Cuentas ficticias de demostración"),
      el("p", { class: "muted" }, "Seleccione una cuenta. Contraseña de demostración: ", el("span", { class: "tag" }, "Lab2026!")),
      el("p", { class: "muted" }, "Solo se almacena el hash SHA-256 con sal; ninguna contraseña se guarda en texto plano."),
      demo))));
  usuario.focus();
}
