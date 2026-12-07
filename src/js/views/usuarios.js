/**
 * usuarios.js — Vista "Usuarios": administración de identidades y roles (RF01, RF02).
 * Los controles administrativos se ocultan a perfiles sin permiso; el interruptor
 * "Prueba negativa" los muestra para demostrar que el MOTOR deniega igualmente.
 */
import { el, tag, limpiar, tarjetaDecision, aviso } from "../ui/dom.js";
import { ROLES, PERMISOS, MATRIZ, permisoDe } from "../core/rbac.js";
import { evaluar } from "../core/engine.js";
import { DEPARTAMENTOS } from "../data/seed.js";
import * as idn from "../modules/identidades.js";

const ui = { q: "", rol: "", depto: "", estado: "", seleccion: null, resultado: null, pruebaNegativa: false, rolMatriz: null, registrado: false };

const opciones = (lista, valor, vacio) => [
  vacio ? el("option", { value: "" }, vacio) : null,
  ...lista.map(([v, t]) => el("option", { value: v, selected: v === valor }, t))
];
const listaRoles = Object.entries(ROLES).map(([k, v]) => [k, v.nombre]);
const listaDeptos = DEPARTAMENTOS.map(d => [d, d]);

export async function renderUsuarios(main, { actor }) {
  if (!ui.registrado) { await idn.registrarConsulta(actor); ui.registrado = true; }
  ui.rolMatriz ??= actor.rol;
  const pintar = () => { limpiar(main); construir(main, actor, pintar); };
  pintar();
}
// Al salir de la vista se vuelve a registrar la consulta en la siguiente visita.
window.addEventListener("hashchange", () => { if (!location.hash.includes("usuarios")) ui.registrado = false; });

function construir(main, actor, pintar) {
  const puede = p => !!permisoDe(actor.rol, p);
  const mostrarAdmin = puede("usuarios:crear") || ui.pruebaNegativa;
  const visibles = idn.usuariosVisibles(actor);

  // Ejecuta una operación del módulo y muestra la decisión del motor.
  const ejecutar = async (promesa, exito) => {
    const res = await promesa;
    ui.resultado = res.r;
    if (res.errores?.length) { aviso(res.errores.join(" "), "bad"); }
    else if (res.r.decision === "PERMITIDO") aviso(exito, "ok");
    else aviso(`DENEGADO · ${res.r.regla}: ${res.r.motivo}`, "bad");
    pintar();
  };

  // ----- Cabecera -----
  main.append(el("div", { class: "cabecera" },
    el("div", {}, el("h1", {}, "Usuarios"), el("p", { class: "muted" }, "Administración de identidades, estados de cuenta y asignación de roles")),
    el("div", { class: "chips" },
      el("span", { class: "aviso-sim" }, "Datos ficticios · simulación académica"),
      el("label", { class: "interruptor" },
        el("input", { type: "checkbox", checked: ui.pruebaNegativa, onchange: e => { ui.pruebaNegativa = e.target.checked; pintar(); } }),
        "Prueba negativa: mostrar controles ocultos"))));

  // ----- Sin permiso para consultar -----
  if (visibles.length === 0) {
    main.append(el("div", { class: "card" },
      el("h2", {}, "Acceso a la vista Usuarios"),
      tarjetaDecision(evaluar({ sujeto: actor, permiso: "usuarios:consultar" }), "usuarios:consultar")));
    return;
  }

  // ----- KPI -----
  const activos = visibles.filter(u => u.estado === "activo").length;
  main.append(el("div", { class: "grid g-4" },
    el("div", { class: "card hero kpi" }, el("span", { class: "muted" }, "Identidades visibles"), el("div", { class: "num" }, visibles.length)),
    el("div", { class: "card kpi" }, el("span", { class: "muted" }, "Cuentas activas"), el("div", { class: "num" }, activos)),
    el("div", { class: "card kpi" }, el("span", { class: "muted" }, "Cuentas deshabilitadas"), el("div", { class: "num" }, visibles.length - activos)),
    el("div", { class: "card kpi" }, el("span", { class: "muted" }, "Su rol"), el("div", { class: "num" }, ROLES[actor.rol].nombre))));
  main.append(el("div", { class: "grid g-2", style: null }, columnaTabla(), columnaLateral()));
  main.querySelector(".g-2").classList.add("mt");

  // ----- Tabla con filtros -----
  function columnaTabla() {
    const filtrados = visibles.filter(u =>
      (!ui.q || (u.nombre + u.id + u.usuario).toLowerCase().includes(ui.q.toLowerCase())) &&
      (!ui.rol || u.rol === ui.rol) && (!ui.depto || u.departamento === ui.depto) && (!ui.estado || u.estado === ui.estado));
    const buscar = el("input", { type: "search", placeholder: "Nombre, ID o usuario", value: ui.q, oninput: e => { ui.q = e.target.value; pintar(); document.querySelector("#q")?.focus(); }, id: "q" });
    return el("div", { class: "card" },
      el("div", { class: "card-cab" }, el("h2", {}, "Directorio de identidades"), el("span", { class: "muted" }, `${filtrados.length} de ${visibles.length}`)),
      el("div", { class: "filtros" },
        el("label", {}, "Buscar", buscar),
        el("label", {}, "Rol", el("select", { onchange: e => { ui.rol = e.target.value; pintar(); } }, opciones(listaRoles, ui.rol, "Todos"))),
        el("label", {}, "Departamento", el("select", { onchange: e => { ui.depto = e.target.value; pintar(); } }, opciones(listaDeptos, ui.depto, "Todos"))),
        el("label", {}, "Estado", el("select", { onchange: e => { ui.estado = e.target.value; pintar(); } }, opciones([["activo", "Activo"], ["deshabilitado", "Deshabilitado"]], ui.estado, "Todos")))),
      el("div", { class: "tabla-wrap" }, el("table", {},
        el("thead", {}, el("tr", {}, ["ID", "Nombre", "Rol", "Departamento", "Estado", "Registro", mostrarAdmin ? "Acciones" : null].filter(Boolean).map(h => el("th", {}, h)))),
        el("tbody", {}, filtrados.map(u => el("tr", {},
          el("td", {}, tag(u.id)),
          el("td", {}, el("strong", {}, u.nombre), el("div", { class: "muted mono" }, u.usuario)),
          el("td", {}, el("span", { class: "tag rol" }, ROLES[u.rol].nombre)),
          el("td", {}, u.departamento),
          el("td", {}, el("span", { class: `pill ${u.estado}` }, u.estado === "activo" ? "Activo" : "Deshabilitado")),
          el("td", { class: "mono" }, u.fechaRegistro),
          mostrarAdmin ? el("td", {}, el("div", { class: "acciones" },
            el("button", { class: "btn mini", onclick: () => { ui.seleccion = u.id; pintar(); } }, "Gestionar"),
            el("button", { class: "btn mini", onclick: () => ejecutar(idn.cambiarEstado(actor, u.id), `Cuenta ${u.id} actualizada`) }, u.estado === "activo" ? "Desactivar" : "Activar"))) : null))))));
  }

  // ----- Columna lateral -----
  function columnaLateral() {
    return el("div", { class: "grid" },
      ui.resultado ? el("div", { class: "card" }, el("h2", {}, "Última decisión del motor"), tarjetaDecision(ui.resultado)) : null,
      mostrarAdmin && ui.seleccion ? tarjetaGestion() : null,
      mostrarAdmin ? tarjetaAlta() : null,
      tarjetaPermisos());
  }

  function tarjetaGestion() {
    const u = idn.usuariosVisibles(actor).find(x => x.id === ui.seleccion) ?? null;
    if (!u) return null;
    const nombre = el("input", { value: u.nombre });
    const depto = el("select", {}, opciones(listaDeptos, u.departamento));
    const rol = el("select", {}, opciones(listaRoles, u.rol));
    return el("div", { class: "card" },
      el("div", { class: "card-cab" }, el("h2", {}, "Gestionar identidad"), tag(u.id)),
      el("div", { class: "form" },
        el("div", { class: "form-fila" }, el("label", {}, "Nombre", nombre), el("label", {}, "Departamento", depto)),
        el("button", { class: "btn primario", onclick: () => ejecutar(idn.modificarUsuario(actor, u.id, { nombre: nombre.value, departamento: depto.value }), "Datos actualizados") }, "Guardar cambios"),
        el("div", { class: "form-fila" }, el("label", {}, "Rol", rol)),
        el("button", { class: "btn", onclick: () => ejecutar(idn.asignarRol(actor, u.id, rol.value), "Rol asignado") }, "Asignar rol"),
        el("button", { class: "btn peligro", onclick: () => { if (confirmarEliminacion(u)) ejecutar(idn.eliminarUsuario(actor, u.id), `Usuario ${u.id} eliminado`).then(() => { ui.seleccion = null; }); } }, "Eliminar usuario"),
        el("button", { class: "btn mini", onclick: () => { ui.seleccion = null; pintar(); } }, "Cerrar")));
  }

  function tarjetaAlta() {
    const f = {
      nombre: el("input", { placeholder: "Nombre completo (ficticio)", maxlength: 60 }),
      usuario: el("input", { placeholder: "nombre.apellido", maxlength: 30 }),
      rol: el("select", {}, opciones(listaRoles, "estudiante")),
      departamento: el("select", {}, opciones(listaDeptos, "Computación"))
    };
    return el("div", { class: "card" },
      el("div", { class: "card-cab" }, el("h2", {}, "Registrar usuario"), el("span", { class: "muted mono" }, "usuarios:crear")),
      el("form", { class: "form", onsubmit: e => { e.preventDefault(); ejecutar(idn.registrarUsuario(actor, Object.fromEntries(Object.entries(f).map(([k, n]) => [k, n.value.trim()]))), "Usuario registrado"); } },
        el("div", { class: "form-fila" }, el("label", {}, "Nombre", f.nombre), el("label", {}, "Usuario", f.usuario)),
        el("div", { class: "form-fila" }, el("label", {}, "Rol", f.rol), el("label", {}, "Departamento", f.departamento)),
        el("p", { class: "muted" }, "Contraseña temporal de demostración: se guarda solo su hash con sal nueva."),
        el("button", { class: "btn primario", type: "submit" }, "Registrar")));
  }

  function tarjetaPermisos() {
    const rol = ui.rolMatriz;
    return el("div", { class: "card sec" },
      el("div", { class: "card-cab" }, el("h2", {}, "Permisos por rol"),
        el("select", { onchange: e => { ui.rolMatriz = e.target.value; pintar(); } }, opciones(listaRoles, rol))),
      el("ul", { class: "perm-lista" }, Object.entries(PERMISOS).map(([p, desc]) => {
        const m = MATRIZ[rol][p];
        return el("li", {},
          el("span", { class: `m ${m ? m.tipo : "no"}` }, m ? (m.tipo === "full" ? "✓" : "◐") : "✕"),
          el("span", {}, desc, " ", el("span", { class: "muted mono" }, p), m?.tipo === "cond" ? el("div", { class: "muted" }, `${m.condicion}: ${m.descripcion}`) : null));
      })));
  }
}

function confirmarEliminacion(u) {
  return window.confirm(`¿Eliminar a ${u.nombre} (${u.id})? Esta acción quedará registrada en auditoría.`);
}
