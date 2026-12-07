/**
 * solicitudes.js — Vista "Solicitudes": simulación de operaciones de acceso (RF05, RF06).
 * A) Solicitud del usuario autenticado, con fecha/hora y contexto editables.
 * B) Simulador de casos de prueba P01–P15 (solo perfiles con acceso a auditoría).
 * Cada decisión se registra en auditoría y, si existe, se contrasta con /api/authorize.
 */
import { el, tag, limpiar, tarjetaDecision, estadoDecision, aviso, fechaCorta } from "../ui/dom.js";
import { evaluarYRegistrar, verificarEnServidor, sujetoPorId } from "../core/engine.js";
import { operacionesDe, buscarRecurso, RECURSOS_SISTEMA, VLAN_POR_ROL } from "../core/policy-engine.js";
import { getEstado } from "../core/store.js";
import { listar } from "../core/audit.js";
import { ROLES, permisoDe, nombreRol } from "../core/rbac.js";
import { CASOS } from "../data/casos-prueba.js";

const TODAS_OPS = ["consultar", "usar", "modificar", "autorizar", "operar", "administrar", "exportar", "eliminar", "asignar_rol"];
const ahoraLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const ui = { recurso: "R-LAB-01", idLibre: "", operacion: "consultar", fecha: null, vlan: null, confiable: true, rolNuevo: "estudiante", resultado: null, servidor: null, solicitud: null, pruebas: {} };

export function renderSolicitudes(main, { actor }) {
  ui.fecha ??= ahoraLocal();
  ui.vlan ??= VLAN_POR_ROL[actor.rol];
  const pintar = () => { limpiar(main); construir(main, actor, pintar); };
  pintar();
}

function catalogo() {
  const s = getEstado();
  return [
    ...s.resources.map(r => [r.id, `${r.id} · ${r.nombre}`]),
    ...s.devices.map(d => [d.id, `${d.id} · ${d.nombre}`]),
    ...RECURSOS_SISTEMA.map(r => [r.id, `${r.id} · ${r.nombre}`])
  ];
}

function construir(main, actor, pintar) {
  const recursoId = (ui.idLibre.trim() || ui.recurso).toUpperCase();
  const rObj = buscarRecurso(recursoId, getEstado());
  const ops = rObj ? operacionesDe(rObj) : TODAS_OPS;
  if (!ops.includes(ui.operacion)) ui.operacion = ops[0];

  main.append(el("div", { class: "cabecera" },
    el("div", {}, el("h1", {}, "Solicitudes"), el("p", { class: "muted" }, "Simulación de operaciones de acceso evaluadas por el motor RBAC + ABAC + ReBAC")),
    el("div", { class: "chips" }, el("span", { class: "aviso-sim" }, "Toda decisión se registra en auditoría"))));

  // ---------- A) Nueva solicitud ----------
  const form = el("form", { class: "form", onsubmit: async e => {
    e.preventDefault();
    const sol = { sujeto: actor, recursoId, operacion: ui.operacion, fecha: new Date(ui.fecha).toISOString(), contexto: { vlanOrigen: Number(ui.vlan), dispositivoConfiable: ui.confiable }, rolNuevo: ui.operacion === "asignar_rol" ? ui.rolNuevo : undefined };
    ui.solicitud = sol;
    ui.resultado = await evaluarYRegistrar(sol, { tipo: "ACCESO" });
    ui.servidor = await verificarEnServidor(sol);
    aviso(`${ui.resultado.decision} · ${ui.resultado.regla}`, ui.resultado.decision === "PERMITIDO" ? "ok" : "bad");
    pintar();
  } },
    el("div", { class: "form-fila" },
      el("label", {}, "Recurso", el("select", { onchange: e => { ui.recurso = e.target.value; ui.idLibre = ""; pintar(); } }, catalogo().map(([v, t]) => el("option", { value: v, selected: v === ui.recurso && !ui.idLibre }, t)))),
      el("label", {}, "…o escriba cualquier identificador", el("input", { class: "mono", value: ui.idLibre, placeholder: "ej. R-XYZ-99", maxlength: 30, onchange: e => { ui.idLibre = e.target.value; pintar(); } }))),
    el("div", { class: "form-fila" },
      el("label", {}, "Operación", el("select", { onchange: e => { ui.operacion = e.target.value; pintar(); } }, ops.map(o => el("option", { value: o, selected: o === ui.operacion }, o)))),
      ui.operacion === "asignar_rol" ? el("label", {}, "Rol a asignar", el("select", { onchange: e => { ui.rolNuevo = e.target.value; } }, Object.entries(ROLES).map(([k, v]) => el("option", { value: k, selected: k === ui.rolNuevo }, v.nombre)))) : null,
      el("label", {}, "Fecha y hora", el("input", { type: "datetime-local", value: ui.fecha, onchange: e => { ui.fecha = e.target.value; } }))),
    el("div", { class: "form-fila" },
      el("label", {}, "VLAN de origen (contexto)", el("select", { onchange: e => { ui.vlan = Number(e.target.value); } }, getEstado().vlans.map(v => el("option", { value: v.id, selected: v.id === Number(ui.vlan) }, `VLAN ${v.id} · ${v.nombre}`)))),
      el("label", {}, "Dispositivo del solicitante", el("select", { onchange: e => { ui.confiable = e.target.value === "si"; } },
        el("option", { value: "si", selected: ui.confiable }, "Confiable (gestionado)"), el("option", { value: "no", selected: !ui.confiable }, "No confiable")))),
    el("div", { class: "filtros" },
      el("button", { class: "btn primario", type: "submit" }, "Evaluar solicitud"),
      el("button", { class: "btn", type: "button", onclick: () => { ui.fecha = ahoraLocal(); ui.vlan = VLAN_POR_ROL[actor.rol]; ui.confiable = true; pintar(); } }, "Restablecer contexto")));

  main.append(el("div", { class: "grid g-2" },
    el("div", { class: "card" },
      el("div", { class: "card-cab" }, el("h2", {}, "Nueva solicitud de acceso"), el("span", { class: "muted mono" }, `${actor.id} · ${nombreRol(actor.rol)}`)),
      form),
    el("div", { class: "grid" }, ui.resultado ? tarjetaResultado() : el("div", { class: "card sec" }, el("h2", {}, "Resultado"), el("p", { class: "muted" }, "Complete la solicitud y presione «Evaluar solicitud». El resultado indicará la regla decisiva y la cadena de evaluación.")))));

  // ---------- B) Simulador de pruebas ----------
  if (permisoDe(actor.rol, "auditoria:consultar")) main.append(simulador());

  // ---------- C) Historial ----------
  const hist = listar().filter(e => e.actorId === actor.id && e.tipo === "ACCESO").slice(-8).reverse();
  main.append(el("div", { class: "card mt" },
    el("div", { class: "card-cab" }, el("h2", {}, "Mis solicitudes recientes"), el("a", { class: "btn mini", href: "#/auditoria" }, "Ver auditoría completa")),
    hist.length === 0 ? el("p", { class: "muted" }, "Aún no hay solicitudes registradas.") :
      el("div", { class: "tabla-wrap" }, el("table", { class: "hist" },
        el("thead", {}, el("tr", {}, ["Evento", "Fecha", "Recurso", "Operación", "Resultado", "Regla"].map(h => el("th", {}, h)))),
        el("tbody", {}, hist.map(e => el("tr", {}, el("td", {}, tag(e.id)), el("td", { class: "mono" }, fechaCorta(e.fecha)), el("td", {}, tag(e.recurso)), el("td", { class: "mono" }, e.operacion), el("td", {}, e.resultado === "INFO" ? "—" : estadoDecision(e.resultado)), el("td", {}, tag(e.regla)))))))));

  function tarjetaResultado() {
    const s = ui.solicitud, r = ui.resultado, sv = ui.servidor;
    let lineaServidor;
    if (!sv?.disponible) lineaServidor = sv?.estado === 401
      ? el("p", { class: "coincide no" }, `Servidor (/api/authorize): ${sv.motivo}`)
      : el("p", { class: "muted" }, "Verificación en servidor (/api/authorize): no disponible en ejecución local. Se activa al desplegar en Azure.");
    else {
      const coincide = sv.decision === r.decision;
      lineaServidor = el("p", { class: `coincide ${coincide ? "si" : "no"}` },
        `Servidor (/api/authorize): ${sv.decision} · ${sv.regla} — ${coincide ? "coincide con la evaluación local" : "DISCREPANCIA: el servidor no confía en los datos locales"}` + (sv.identidadPlataforma ? ` · solicitado por ${sv.identidadPlataforma.usuario} (${sv.identidadPlataforma.proveedor})` : ""));
    }
    return el("div", { class: "card" },
      el("div", { class: "card-cab" }, el("h2", {}, "Resultado de la solicitud"), estadoDecision(r.decision)),
      el("table", {}, el("tbody", {}, [
        ["Identidad", `${s.sujeto.id} · ${s.sujeto.nombre} (${nombreRol(s.sujeto.rol)})`],
        ["Recurso", s.recursoId], ["Operación", s.operacion + (r.permiso ? `  →  permiso ${r.permiso}` : "")],
        ["Fecha y hora", fechaCorta(s.fecha)], ["Contexto", `VLAN ${s.contexto.vlanOrigen} · dispositivo ${s.contexto.dispositivoConfiable ? "confiable" : "no confiable"}`]
      ].map(([k, v]) => el("tr", {}, el("th", {}, k), el("td", { class: k === "Recurso" ? "mono" : null }, v))))),
      tarjetaDecision(r, "Explicación"),
      r.adicionales?.length ? el("p", { class: "muted" }, "Otras reglas incumplidas: ", r.adicionales.join(" · ")) : null,
      lineaServidor);
  }

  function simulador() {
    const ejecutar = async caso => {
      const sujeto = caso.sujeto ? sujetoPorId(caso.sujeto) : null;
      const sol = { sujeto, recursoId: caso.recurso, operacion: caso.operacion, fecha: caso.fecha, rolNuevo: caso.rolNuevo };
      const r = await evaluarYRegistrar(sol, { tipo: "PRUEBA", simuladoPor: actor });
      const sv = await verificarEnServidor(sol);
      ui.pruebas[caso.id] = { r, sv, ok: r.decision === caso.esperado };
    };
    const filas = CASOS.filter(c => ui.pruebas[c.id]);
    const aprobadas = filas.filter(c => ui.pruebas[c.id].ok).length;
    return el("div", { class: "card mt" },
      el("div", { class: "card-cab" },
        el("div", {}, el("h2", {}, "Simulador de casos de prueba P01–P15"),
          el("p", { class: "muted" }, "Evalúa cada escenario con la identidad indicada y fecha fija. No ejecuta la operación; solo obtiene y registra la decisión.")),
        el("div", { class: "filtros" },
          filas.length ? el("span", { class: `coincide ${aprobadas === filas.length ? "si" : "no"}` }, `${aprobadas}/${filas.length} con el resultado esperado`) : null,
          el("button", { class: "btn primario", onclick: async () => { for (const c of CASOS) await ejecutar(c); aviso("Se ejecutaron los 15 casos de prueba", "ok"); pintar(); } }, "Ejecutar los 15 casos"))),
      el("div", { class: "preset-grid" }, CASOS.map(c => el("button", { class: "btn preset", onclick: async () => { await ejecutar(c); pintar(); } },
        el("span", {}, el("strong", {}, c.id), " · ", c.escenario),
        el("span", { class: "muted mono" }, `${c.sujeto ?? "anónimo"} → ${c.recurso} : ${c.operacion}`),
        el("span", { class: `esp ${c.esperado === "PERMITIDO" ? "ok" : "bad"}` }, `Esperado: ${c.esperado}${c.nota ? ` (${c.nota})` : ""}`)))),
      filas.length ? el("div", { class: "tabla-wrap mt" }, el("table", {},
        el("thead", {}, el("tr", {}, ["ID", "Escenario", "Esperado", "Obtenido", "Regla decisiva", "Explicación", "Servidor", "✓"].map(h => el("th", {}, h)))),
        el("tbody", {}, filas.map(c => {
          const p = ui.pruebas[c.id];
          return el("tr", {}, el("td", {}, tag(c.id)), el("td", {}, c.escenario), el("td", { class: "mono" }, c.esperado), el("td", {}, estadoDecision(p.r.decision)),
            el("td", {}, tag(p.r.regla)), el("td", { class: "muted" }, p.r.motivo),
            el("td", { class: "mono" }, p.sv?.disponible ? `${p.sv.decision}` : (p.sv?.estado === 401 ? "401" : "local")),
            el("td", { class: `coincide ${p.ok ? "si" : "no"}` }, p.ok ? "✓" : "✕"));
        })))) : null);
  }
}
