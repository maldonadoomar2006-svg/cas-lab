/**
 * red.js — Vista "Red": segmentos lógicos, equipos por VLAN, reglas ACL y simulador de comunicación (RF10).
 */
import { el, tag, limpiar, aviso } from "../ui/dom.js";
import { getEstado } from "../core/store.js";
import { evaluarACL } from "../core/policy-engine.js";
import * as red from "../modules/red.js";

const ui = { origen: "VLAN-30", destino: "VLAN-10", resultado: null, condiciones: {} };
const COLOR = { 10: "v10", 20: "v20", 30: "v30", 40: "v40", 50: "v50" };

export function renderRed(main, { actor }) {
  const pintar = () => { limpiar(main); construir(main, actor, pintar); };
  pintar();
}

const decisionRed = ok => el("span", { class: `decision ${ok ? "ok" : "bad"}` }, ok ? "✓ PERMITIR" : "✕ DENEGAR");

function construir(main, actor, pintar) {
  const s = getEstado();
  const todos = red.nodos();

  main.append(el("div", { class: "cabecera" },
    el("div", {}, el("h1", {}, "Red"), el("p", { class: "muted" }, "Segmentación lógica del laboratorio, reglas ACL y simulación de comunicaciones")),
    el("div", { class: "chips" }, el("span", { class: "aviso-sim" }, "Red simulada · ACL evaluadas en orden, denegar por defecto"))));

  // ---------- Mapa de segmentos ----------
  main.append(el("div", { class: "card" },
    el("div", { class: "card-cab" }, el("h2", {}, "Mapa de segmentos"), el("span", { class: "muted" }, "Firewall / router del laboratorio aplica las ACL entre VLAN")),
    el("div", { class: "red-core" }, el("span", { class: "tag" }, "FW-LAB-01"), " Firewall / router de núcleo · enrutamiento inter-VLAN"),
    el("div", { class: "red-mapa" }, s.vlans.map(v => el("div", { class: `segmento ${COLOR[v.id]}` },
      el("div", { class: "seg-cab" }, el("strong", {}, `VLAN ${v.id}`), el("span", {}, v.nombre)),
      el("ul", {}, todos.filter(n => n.tipo !== "segmento" && n.vlan === v.id).map(n => el("li", {}, tag(n.id), el("span", { class: "muted" }, n.nombre)))),
      v.id === 20 ? el("p", { class: "muted" }, "Estaciones de trabajo de profesores") : null,
      v.id === 10 ? el("p", { class: "muted" }, "Estaciones de administración y técnicos") : null)))));

  // ---------- Simulador ----------
  const opciones = sel => todos.map(n => el("option", { value: n.id, selected: n.id === sel }, `${n.id} · VLAN ${n.vlan}${n.tipo === "segmento" ? "" : " · " + n.nombre}`));
  const r = ui.resultado;
  main.append(el("div", { class: "grid g-2 mt" },
    el("div", { class: "card" },
      el("div", { class: "card-cab" }, el("h2", {}, "Simular comunicación"), el("span", { class: "muted mono" }, "origen → destino")),
      el("div", { class: "form" },
        el("div", { class: "form-fila" },
          el("label", {}, "Origen", el("select", { onchange: e => { ui.origen = e.target.value; } }, opciones(ui.origen))),
          el("label", {}, "Destino", el("select", { onchange: e => { ui.destino = e.target.value; } }, opciones(ui.destino)))),
        el("div", { class: "filtros" },
          el("button", { class: "btn primario", onclick: async () => { ui.resultado = await red.simular(actor, ui.origen, ui.destino); aviso(`${ui.resultado.permitido ? "PERMITIDO" : "DENEGADO"} · ${ui.resultado.regla}`, ui.resultado.permitido ? "ok" : "bad"); pintar(); } }, "Simular comunicación"),
          el("button", { class: "btn", onclick: () => { [ui.origen, ui.destino] = [ui.destino, ui.origen]; pintar(); } }, "⇄ Invertir"))),
      r ? el("div", { class: `resultado ${r.permitido ? "ok" : "bad"}` },
        el("div", { class: "resultado-cab" }, el("span", { class: `decision ${r.permitido ? "ok" : "bad"}` }, r.permitido ? "✓ PERMITIDO" : "✕ DENEGADO"), el("span", { class: "muted" }, "Resultado de la comunicación")),
        el("p", {}, tag(r.origen.id), ` (VLAN ${r.origen.vlan})  →  `, tag(r.destino.id), ` (VLAN ${r.destino.vlan})`),
        el("p", {}, el("strong", {}, "Regla: "), tag(r.regla), " ", r.motivo)) : null),
    el("div", { class: "card sec" },
      el("h2", {}, "Matriz de comunicación entre segmentos"),
      el("p", { class: "muted" }, "Fila = origen · columna = destino. Resultado de evaluar las ACL."),
      el("table", { class: "matriz-red" },
        el("thead", {}, el("tr", {}, el("th", {}, "Origen \\ Destino"), s.vlans.map(v => el("th", {}, `VLAN ${v.id}`)))),
        el("tbody", {}, s.vlans.map(o => el("tr", {}, el("th", {}, `VLAN ${o.id}`), s.vlans.map(d => {
          const x = evaluarACL(o.id, d.id, s.acl);
          return el("td", { class: x.permitido ? "ok" : "bad", title: x.motivo }, x.permitido ? "✓" : "✕", el("div", { class: "mono" }, x.regla));
        }))))))));

  // ---------- Reglas ACL ----------
  main.append(el("div", { class: "card mt" },
    el("div", { class: "card-cab" }, el("h2", {}, "Reglas ACL"), el("span", { class: "muted" }, "Se evalúan en orden; la primera que coincide decide. Sin coincidencia → ACL-00 (denegar).")),
    el("div", { class: "tabla-wrap" }, el("table", {},
      el("thead", {}, el("tr", {}, ["Orden", "Regla", "Origen", "Destino", "Acción", "Descripción"].map(h => el("th", {}, h)))),
      el("tbody", {},
        el("tr", {}, el("td", { class: "mono" }, "0"), el("td", {}, tag("ACL-SEG")), el("td", {}, "VLAN n"), el("td", {}, "VLAN n"), el("td", {}, decisionRed(true)), el("td", {}, "Tráfico dentro del mismo segmento")),
        s.acl.map((a, i) => el("tr", {}, el("td", { class: "mono" }, i + 1), el("td", {}, tag(a.id)),
          el("td", {}, tag(a.origen === "*" ? "Cualquiera" : `VLAN ${a.origen}`)), el("td", {}, tag(a.destino === "*" ? "Cualquiera" : `VLAN ${a.destino}`)),
          el("td", {}, decisionRed(a.accion === "PERMITIR")), el("td", {}, a.descripcion))),
        el("tr", {}, el("td", { class: "mono" }, "∞"), el("td", {}, tag("ACL-00")), el("td", {}, "Cualquiera"), el("td", {}, "Cualquiera"), el("td", {}, decisionRed(false)), el("td", {}, "Denegar por defecto")))))));

  // ---------- Condiciones mínimas ----------
  const filas = red.CONDICIONES.filter(c => ui.condiciones[c.id]);
  main.append(el("div", { class: "card mt" },
    el("div", { class: "card-cab" },
      el("div", {}, el("h2", {}, "Pruebas de las condiciones mínimas (sección 7.8)"), el("p", { class: "muted" }, "Cada prueba simula la comunicación y la registra en auditoría.")),
      el("button", { class: "btn primario", onclick: async () => { for (const c of red.CONDICIONES) ui.condiciones[c.id] = await red.simular(actor, c.origen, c.destino); aviso("Condiciones de red evaluadas", "ok"); pintar(); } }, "Probar las 5 condiciones")),
    el("div", { class: "tabla-wrap" }, el("table", {},
      el("thead", {}, el("tr", {}, ["ID", "Condición", "Origen → destino", "Esperado", "Obtenido", "Regla", "✓"].map(h => el("th", {}, h)))),
      el("tbody", {}, red.CONDICIONES.map(c => {
        const x = ui.condiciones[c.id];
        return el("tr", {}, el("td", {}, tag(c.id)), el("td", {}, c.texto), el("td", { class: "mono" }, `${c.origen} → ${c.destino}`),
          el("td", { class: "mono" }, c.esperado ? "PERMITIR" : "DENEGAR"),
          el("td", {}, x ? decisionRed(x.permitido) : el("span", { class: "muted" }, "—")),
          el("td", {}, x ? tag(x.regla) : "—"),
          el("td", { class: x ? `coincide ${x.permitido === c.esperado ? "si" : "no"}` : "" }, x ? (x.permitido === c.esperado ? "✓" : "✕") : ""));
      })))),
    filas.length ? el("p", { class: `coincide ${filas.every(c => ui.condiciones[c.id].permitido === c.esperado) ? "si" : "no"}` }, `${filas.filter(c => ui.condiciones[c.id].permitido === c.esperado).length}/${red.CONDICIONES.length} condiciones cumplidas`) : null));
}
