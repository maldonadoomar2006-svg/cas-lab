/**
 * auditoria.js — Vista "Auditoría": consulta, filtros, integridad y exportación (RF07, RF08, RF12).
 * Consultar y exportar: Administrador y Auditor. Modificar o eliminar: NINGÚN rol (RBAC-00).
 */
import { el, tag, limpiar, tarjetaDecision, estadoDecision, aviso, fechaCorta } from "../ui/dom.js";
import { evaluar, evaluarYRegistrar } from "../core/engine.js";
import { listar, verificar, aCSV, aJSON } from "../core/audit.js";
import { nombreRol } from "../core/rbac.js";

const ui = { registrado: false, usuario: "", desde: "", hasta: "", recurso: "", resultado: "", tipo: "", q: "", integridad: null, resultadoOp: null, pruebaNegativa: false };
const TIPOS_REQUERIDOS = [
  ["LOGIN", "Inicio de sesión"], ["LOGOUT", "Cierre de sesión"], ["ACCESO_OK", "Solicitud de acceso permitida"], ["ACCESO_NO", "Solicitud de acceso denegada"],
  ["ROL", "Modificación de roles"], ["POLITICA", "Modificación de políticas"], ["DISPOSITIVO", "Modificación de dispositivos"], ["ADMIN_NO_AUTORIZADO", "Intento de operación administrativa no autorizada"]
];
window.addEventListener("hashchange", () => { if (!location.hash.includes("auditoria")) ui.registrado = false; });

function descargar(nombre, contenido, tipo) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = el("a", { href: url, download: nombre });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function renderAuditoria(main, { actor }) {
  if (!ui.registrado) {
    ui.consulta = await evaluarYRegistrar({ sujeto: actor, recursoId: "SYS-AUDIT", operacion: "consultar" }, { tipo: "ACCESO" });
    ui.registrado = true;
  }
  const pintar = () => { limpiar(main); construir(main, actor, pintar); };
  pintar();
}

function construir(main, actor, pintar) {
  main.append(el("div", { class: "cabecera" },
    el("div", {}, el("h1", {}, "Auditoría"), el("p", { class: "muted" }, "Registro de solo anexado de inicios de sesión, solicitudes y cambios administrativos")),
    el("div", { class: "chips" },
      el("span", { class: "aviso-sim" }, "Eventos encadenados con SHA-256"),
      el("label", { class: "interruptor" }, el("input", { type: "checkbox", checked: ui.pruebaNegativa, onchange: e => { ui.pruebaNegativa = e.target.checked; pintar(); } }), "Prueba negativa"))));

  if (evaluar({ sujeto: actor, recursoId: "SYS-AUDIT", operacion: "consultar" }).decision !== "PERMITIDO") {
    main.append(el("div", { class: "card" }, el("h2", {}, "Acceso a la vista Auditoría"), tarjetaDecision(ui.consulta, "auditoria:consultar")));
    return;
  }

  const todos = listar();
  const filtrados = todos.filter(e =>
    (!ui.usuario || e.actorId === ui.usuario) && (!ui.recurso || e.recurso.toUpperCase().includes(ui.recurso.toUpperCase())) &&
    (!ui.resultado || e.resultado === ui.resultado) && (!ui.tipo || e.tipo === ui.tipo) &&
    (!ui.desde || e.fecha.slice(0, 10) >= ui.desde) && (!ui.hasta || e.fecha.slice(0, 10) <= ui.hasta) &&
    (!ui.q || JSON.stringify(e).toLowerCase().includes(ui.q.toLowerCase()))).reverse();

  const operar = async (operacion, accion) => {
    const r = await evaluarYRegistrar({ sujeto: actor, recursoId: "SYS-AUDIT", operacion }, { tipo: "ACCESO" });
    ui.resultadoOp = { r, titulo: `auditoría · ${operacion}` };
    if (r.decision === "PERMITIDO") accion?.(); else aviso(`DENEGADO · ${r.regla}: ${r.motivo}`, "bad");
    pintar();
  };

  // ---------- KPI ----------
  const n = f => todos.filter(f).length;
  main.append(el("div", { class: "grid g-4" },
    el("div", { class: "card hero kpi" }, el("span", { class: "muted" }, "Eventos registrados"), el("div", { class: "num" }, todos.length)),
    el("div", { class: "card kpi" }, el("span", { class: "muted" }, "Permitidos"), el("div", { class: "num ok-t" }, n(e => e.resultado === "PERMITIDO"))),
    el("div", { class: "card kpi" }, el("span", { class: "muted" }, "Denegados"), el("div", { class: "num bad-t" }, n(e => e.resultado === "DENEGADO"))),
    el("div", { class: "card kpi" }, el("span", { class: "muted" }, "Intentos administrativos no autorizados"), el("div", { class: "num bad-t" }, n(e => e.tipo === "ADMIN_NO_AUTORIZADO")))));

  // ---------- Integridad, exportación y cobertura ----------
  const ig = ui.integridad;
  const cubre = id => id === "ACCESO_OK" ? n(e => ["ACCESO", "PRUEBA"].includes(e.tipo) && e.resultado === "PERMITIDO")
    : id === "ACCESO_NO" ? n(e => ["ACCESO", "PRUEBA"].includes(e.tipo) && e.resultado === "DENEGADO") : n(e => e.tipo === id);
  main.append(el("div", { class: "grid g-2 mt" },
    el("div", { class: "grid" },
      el("div", { class: "card" },
        el("div", { class: "card-cab" }, el("h2", {}, "Integridad y exportación"), el("span", { class: "muted mono" }, "auditoria:exportar")),
        el("div", { class: "filtros" },
          el("button", { class: "btn primario", onclick: async () => { ui.integridad = await verificar(); aviso(ui.integridad.integra ? "Cadena íntegra" : `Alteración detectada en ${ui.integridad.eventoId}`, ui.integridad.integra ? "ok" : "bad"); pintar(); } }, "Verificar integridad"),
          el("button", { class: "btn", onclick: () => operar("exportar", () => { descargar(`auditoria-caslab-${new Date().toISOString().slice(0, 10)}.csv`, aCSV(filtrados), "text/csv;charset=utf-8"); aviso(`Exportados ${filtrados.length} eventos (CSV)`, "ok"); }) }, "Exportar CSV"),
          el("button", { class: "btn", onclick: () => operar("exportar", () => { descargar(`auditoria-caslab-${new Date().toISOString().slice(0, 10)}.json`, aJSON(filtrados), "application/json"); aviso(`Exportados ${filtrados.length} eventos (JSON)`, "ok"); }) }, "Exportar JSON"),
          ui.pruebaNegativa ? el("button", { class: "btn peligro", onclick: () => operar("eliminar") }, "Eliminar registros") : null,
          ui.pruebaNegativa ? el("button", { class: "btn peligro", onclick: () => operar("modificar") }, "Modificar un registro") : null),
        ig ? el("div", { class: `resultado ${ig.integra ? "ok" : "bad"}` },
          el("div", { class: "resultado-cab" }, el("span", { class: `decision ${ig.integra ? "ok" : "bad"}` }, ig.integra ? "✓ CADENA ÍNTEGRA" : "✕ ALTERACIÓN DETECTADA")),
          el("p", {}, ig.integra ? `Se verificaron ${ig.total} eventos: cada hash coincide con su contenido y con el evento anterior.` : `Evento ${ig.eventoId}: ${ig.motivo}.`)) : null,
        el("p", { class: "muted" }, "La exportación incluye solo los eventos filtrados. Las celdas que comienzan con = + - @ se neutralizan para evitar inyección de fórmulas en hojas de cálculo.")),
      ui.resultadoOp ? el("div", { class: "card" }, el("h2", {}, "Última decisión del motor"), el("p", { class: "muted" }, ui.resultadoOp.titulo), tarjetaDecision(ui.resultadoOp.r)) : null),
    el("div", { class: "card sec" },
      el("h2", {}, "Eventos requeridos registrados"),
      el("ul", { class: "perm-lista" }, TIPOS_REQUERIDOS.map(([id, t]) => { const c = cubre(id); return el("li", {}, el("span", { class: `m ${c ? "full" : "no"}` }, c ? "✓" : "○"), el("span", {}, t, " ", el("span", { class: "muted mono" }, `(${c})`))); })))));

  // ---------- Filtros y tabla ----------
  const usuarios = [...new Map(todos.map(e => [e.actorId, e.actorNombre])).entries()];
  const sel = (valor, opciones, vacio, f) => el("select", { onchange: e => { f(e.target.value); pintar(); } }, el("option", { value: "" }, vacio), opciones.map(([v, t]) => el("option", { value: v, selected: v === valor }, t)));
  main.append(el("div", { class: "card mt" },
    el("div", { class: "card-cab" }, el("h2", {}, "Registro de eventos"), el("span", { class: "muted" }, `${filtrados.length} de ${todos.length} eventos${filtrados.length > 200 ? " · se muestran los 200 más recientes" : ""}`)),
    el("div", { class: "filtros" },
      el("label", {}, "Usuario", sel(ui.usuario, usuarios.map(([id, nom]) => [id, `${id} · ${nom}`]), "Todos", v => { ui.usuario = v; })),
      el("label", {}, "Desde", el("input", { type: "date", value: ui.desde, onchange: e => { ui.desde = e.target.value; pintar(); } })),
      el("label", {}, "Hasta", el("input", { type: "date", value: ui.hasta, onchange: e => { ui.hasta = e.target.value; pintar(); } })),
      el("label", {}, "Recurso", el("input", { value: ui.recurso, placeholder: "ej. R-PC-12", class: "mono", onchange: e => { ui.recurso = e.target.value; pintar(); } })),
      el("label", {}, "Resultado", sel(ui.resultado, [["PERMITIDO", "Permitido"], ["DENEGADO", "Denegado"], ["INFO", "Informativo"]], "Todos", v => { ui.resultado = v; })),
      el("label", {}, "Tipo", sel(ui.tipo, [...new Set(todos.map(e => e.tipo))].map(t => [t, t]), "Todos", v => { ui.tipo = v; })),
      el("label", {}, "Texto", el("input", { value: ui.q, placeholder: "regla, motivo…", onchange: e => { ui.q = e.target.value; pintar(); } })),
      el("button", { class: "btn", onclick: () => { Object.assign(ui, { usuario: "", desde: "", hasta: "", recurso: "", resultado: "", tipo: "", q: "" }); pintar(); } }, "Limpiar filtros")),
    el("div", { class: "tabla-wrap" }, el("table", { class: "hist" },
      el("thead", {}, el("tr", {}, ["Evento", "Fecha y hora", "Identidad", "Tipo", "Recurso", "Operación", "Resultado", "Regla", "Motivo"].map(h => el("th", {}, h)))),
      el("tbody", {}, filtrados.slice(0, 200).map(e => el("tr", {},
        el("td", {}, tag(e.id)), el("td", { class: "mono" }, fechaCorta(e.fecha)),
        el("td", {}, tag(e.actorId), el("div", { class: "muted" }, e.actorRol === "—" ? e.actorNombre : nombreRol(e.actorRol))),
        el("td", {}, el("span", { class: `tag neutro ${e.tipo === "ADMIN_NO_AUTORIZADO" ? "clas-restringida" : ""}` }, e.tipo)),
        el("td", {}, tag(e.recurso)), el("td", { class: "mono" }, e.operacion),
        el("td", {}, e.resultado === "INFO" ? el("span", { class: "muted" }, "INFO") : estadoDecision(e.resultado)),
        el("td", {}, tag(e.regla)), el("td", { class: "muted motivo" }, e.motivo))))))));
}
