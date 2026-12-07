/**
 * panel.js — Vista "Panel principal": resumen del sistema, usuarios, recursos y solicitudes,
 * estado de seguridad y consulta de resultados de pruebas (RF11, RF12).
 */
import { el, tag, limpiar, estadoDecision, aviso, fechaCorta } from "../ui/dom.js";
import { getEstado } from "../core/store.js";
import { listar, verificar } from "../core/audit.js";
import { permisoDe, nombreRol, ROLES } from "../core/rbac.js";
import { CASOS, NEGATIVOS, MANUALES } from "../data/casos-prueba.js";
import { CONDICIONES } from "../modules/red.js";
import * as pr from "../modules/pruebas.js";

const ui = { integridad: null, filtroSuite: "" };

function descargar(nombre, contenido) {
  const url = URL.createObjectURL(new Blob([contenido], { type: "text/csv;charset=utf-8" }));
  const a = el("a", { href: url, download: nombre }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function renderPanel(main, { actor }) {
  const pintar = () => { limpiar(main); construir(main, actor, pintar); };
  pintar();
}

function construir(main, actor, pintar) {
  const s = getEstado();
  const global = !!permisoDe(actor.rol, "auditoria:consultar");
  const eventos = listar();
  const propios = eventos.filter(e => e.actorId === actor.id);
  const base = global ? eventos : propios;
  const sol = base.filter(e => ["ACCESO", "PRUEBA", "DISPOSITIVO", "RED"].includes(e.tipo));
  const hoy = new Date().toISOString().slice(0, 10);

  main.append(el("div", { class: "cabecera" },
    el("div", {}, el("h1", {}, "Panel principal"), el("p", { class: "muted" }, `Hola, ${actor.nombre.split(" ")[0]} · ${nombreRol(actor.rol)} · ${global ? "vista global del sistema" : "vista de su actividad"}`)),
    el("div", { class: "chips" }, el("span", { class: "aviso-sim" }, "Prototipo académico · datos ficticios"))));

  // ---------- KPI ----------
  main.append(el("div", { class: "grid g-4" },
    global ? el("div", { class: "card hero kpi" }, el("span", { class: "muted" }, "Usuarios activos"), el("div", { class: "num" }, `${s.users.filter(u => u.estado === "activo").length}/${s.users.length}`))
      : el("div", { class: "card hero kpi" }, el("span", { class: "muted" }, "Su rol"), el("div", { class: "num" }, nombreRol(actor.rol))),
    el("div", { class: "card kpi" }, el("span", { class: "muted" }, global ? "Recursos protegidos" : "Relaciones ReBAC"), el("div", { class: "num" }, global ? s.resources.length : s.relations.filter(r => r.sujeto === actor.id).length)),
    el("div", { class: "card kpi" }, el("span", { class: "muted" }, global ? "Dispositivos habilitados" : "Solicitudes hoy"), el("div", { class: "num" }, global ? `${s.devices.filter(d => d.estado === "habilitado").length}/${s.devices.length}` : sol.filter(e => e.fecha.slice(0, 10) === hoy).length)),
    el("div", { class: "card kpi" }, el("span", { class: "muted" }, "Solicitudes permitidas / denegadas"),
      el("div", { class: "num" }, el("span", { class: "ok-t" }, sol.filter(e => e.resultado === "PERMITIDO").length), " / ", el("span", { class: "bad-t" }, sol.filter(e => e.resultado === "DENEGADO").length)))));

  // ---------- Actividad y seguridad ----------
  const ig = ui.integridad;
  main.append(el("div", { class: "grid g-2 mt" },
    el("div", { class: "card" },
      el("div", { class: "card-cab" }, el("h2", {}, global ? "Actividad reciente del sistema" : "Su actividad reciente"), global ? el("a", { class: "btn mini", href: "#/auditoria" }, "Auditoría") : el("a", { class: "btn mini", href: "#/solicitudes" }, "Nueva solicitud")),
      base.length === 0 ? el("p", { class: "muted" }, "Sin actividad todavía.") :
        el("table", { class: "hist" }, el("tbody", {}, base.slice(-8).reverse().map(e => el("tr", {},
          el("td", {}, tag(e.id)), el("td", { class: "mono" }, fechaCorta(e.fecha)), el("td", {}, tag(e.actorId)),
          el("td", { class: "mono" }, `${e.recurso} · ${e.operacion}`), el("td", {}, e.resultado === "INFO" ? el("span", { class: "muted" }, "INFO") : estadoDecision(e.resultado)), el("td", {}, tag(e.regla))))))),
    el("div", { class: "card sec" },
      el("h2", {}, "Estado de seguridad"),
      el("ul", { class: "perm-lista" },
        el("li", {}, el("span", { class: "m full" }, "✓"), el("span", {}, `Políticas ABAC activas: ${Object.values(s.politicas).filter(p => p.activa).length} de ${Object.keys(s.politicas).length}`)),
        el("li", {}, el("span", { class: "m full" }, "✓"), el("span", {}, `Reglas ACL configuradas: ${s.acl.length} + denegar por defecto`)),
        el("li", {}, el("span", { class: "m full" }, "✓"), el("span", {}, `Relaciones ReBAC: ${s.relations.length}`)),
        el("li", {}, el("span", { class: `m ${s.users.some(u => u.estado !== "activo") ? "cond" : "full"}` }, "◐"), el("span", {}, `Cuentas deshabilitadas: ${s.users.filter(u => u.estado !== "activo").length}`)),
        el("li", {}, el("span", { class: `m ${s.devices.some(d => !d.confiable) ? "no" : "full"}` }, s.devices.some(d => !d.confiable) ? "!" : "✓"), el("span", {}, `Dispositivos no confiables: ${s.devices.filter(d => !d.confiable).length}`))),
      global ? el("div", { class: "filtros mt" },
        el("button", { class: "btn", onclick: async () => { ui.integridad = await verificar(); pintar(); } }, "Verificar integridad de auditoría"),
        ig ? el("span", { class: `decision ${ig.integra ? "ok" : "bad"}` }, ig.integra ? `✓ ÍNTEGRA (${ig.total})` : `✕ ALTERADA · ${ig.eventoId}`) : null) : null)));

  // ---------- Resultados de pruebas ----------
  if (!global) return;
  const ej = pr.ultimaEjecucion();
  const suites = ["Casos mínimos", "Pruebas negativas", "Condiciones de red"];
  const res = ej?.resultados ?? [];
  const filas = res.filter(r => !ui.filtroSuite || r.suite === ui.filtroSuite);
  main.append(el("div", { class: "card mt" },
    el("div", { class: "card-cab" },
      el("div", {}, el("h2", {}, "Resultados de las pruebas"),
        el("p", { class: "muted" }, ej ? `Última ejecución: ${fechaCorta(ej.fecha)} por ${ej.por} · ${res.filter(r => r.ok).length}/${res.length} con el resultado esperado` : `Aún no se ejecutan. Incluye ${CASOS.length} casos mínimos, ${NEGATIVOS.length} pruebas negativas y ${CONDICIONES.length} condiciones de red.`)),
      el("div", { class: "filtros" },
        el("button", { class: "btn primario", onclick: async () => { await pr.ejecutarTodas(actor); aviso("Pruebas ejecutadas y registradas en auditoría", "ok"); pintar(); } }, `Ejecutar ${CASOS.length + NEGATIVOS.length + CONDICIONES.length} pruebas`),
        ej ? el("button", { class: "btn", onclick: () => descargar(`pruebas-caslab-${ej.fecha.slice(0, 10)}.csv`, pr.aCSV(ej)) }, "Exportar resultados (CSV)") : null)),
    ej ? el("div", { class: "grid g-3" }, suites.map(su => { const x = res.filter(r => r.suite === su); const ok = x.filter(r => r.ok).length;
      return el("button", { class: `card kpi suite ${ui.filtroSuite === su ? "activa" : ""}`, onclick: () => { ui.filtroSuite = ui.filtroSuite === su ? "" : su; pintar(); } },
        el("span", { class: "muted" }, su), el("div", { class: `num ${ok === x.length ? "ok-t" : "bad-t"}` }, `${ok}/${x.length}`)); })) : null,
    filas.length ? el("div", { class: "tabla-wrap mt" }, el("table", { class: "hist" },
      el("thead", {}, el("tr", {}, ["ID", "Escenario", "Solicitud", "Esperado", "Obtenido", "Regla", "Explicación", "✓"].map(h => el("th", {}, h)))),
      el("tbody", {}, filas.map(r => el("tr", {}, el("td", {}, tag(r.id)), el("td", {}, r.escenario), el("td", { class: "mono" }, r.solicitud),
        el("td", { class: "mono" }, r.esperado), el("td", {}, estadoDecision(r.obtenido)), el("td", {}, tag(r.regla)), el("td", { class: "muted motivo" }, r.motivo),
        el("td", { class: `coincide ${r.ok ? "si" : "no"}` }, r.ok ? "✓" : "✕")))))) : null,
    el("details", { class: "mt" }, el("summary", {}, `Pruebas manuales (${MANUALES.length}) — se documentan con capturas`),
      el("table", { class: "hist" }, el("thead", {}, el("tr", {}, ["ID", "Escenario", "Pasos", "Resultado esperado"].map(h => el("th", {}, h)))),
        el("tbody", {}, MANUALES.map(m => el("tr", {}, el("td", {}, tag(m.id)), el("td", {}, m.escenario), el("td", { class: "muted" }, m.pasos), el("td", {}, m.esperado))))))));
}
