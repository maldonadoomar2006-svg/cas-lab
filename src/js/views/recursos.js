/**
 * recursos.js — Vista "Recursos": consulta y administración de recursos protegidos (RF03).
 * Ruta de detalle: #/recursos/<ID>. Abrir un ID directamente NO concede acceso:
 * el motor evalúa la solicitud y la registra, igual que cualquier otra.
 */
import { el, tag, limpiar, tarjetaDecision, estadoDecision, aviso } from "../ui/dom.js";
import { evaluar, evaluarYRegistrar } from "../core/engine.js";
import { operacionesDe, buscarRecurso } from "../core/policy-engine.js";
import { getEstado } from "../core/store.js";
import { permisoDe, nombreRol } from "../core/rbac.js";
import { DEPARTAMENTOS } from "../data/seed.js";
import * as rec from "../modules/recursos.js";

const ui = { q: "", tipo: "", depto: "", clas: "", vlan: "", resultado: null, ultimoRegistrado: null, pruebaNegativa: false };
const opts = (lista, valor, vacio) => [vacio ? el("option", { value: "" }, vacio) : null, ...lista.map(([v, t]) => el("option", { value: v, selected: String(v) === String(valor) }, t))];

export async function renderRecursos(main, { actor, param }) {
  const pintar = () => { limpiar(main); construir(main, actor, param, pintar); };
  // Abrir un recurso por su ID se registra como solicitud de consulta.
  if (param && ui.ultimoRegistrado !== param) {
    ui.ultimoRegistrado = param;
    ui.resultadoOp = null;
    ui.resultado = await evaluarYRegistrar({ sujeto: actor, recursoId: param, operacion: "consultar" }, { tipo: "ACCESO" });
  }
  if (!param) ui.ultimoRegistrado = null;
  pintar();
}

function construir(main, actor, param, pintar) {
  const puedeCrear = !!permisoDe(actor.rol, "recursos:crear");
  const visibles = rec.recursosVisibles(actor);

  main.append(el("div", { class: "cabecera" },
    el("div", {}, el("h1", {}, param ? "Detalle del recurso" : "Recursos"), el("p", { class: "muted" }, "Equipos, servidores, laboratorios y recursos académicos protegidos")),
    el("div", { class: "chips" },
      el("span", { class: "aviso-sim" }, "Solo se listan los recursos que su rol puede consultar"),
      el("label", { class: "interruptor" }, el("input", { type: "checkbox", checked: ui.pruebaNegativa, onchange: e => { ui.pruebaNegativa = e.target.checked; pintar(); } }), "Prueba negativa"))));

  if (param) return detalle();

  // Acceso directo por identificador (demuestra que conocer el ID no basta)
  const idInput = el("input", { placeholder: "ej. R-SRV-ADM", class: "mono", maxlength: 30 });
  main.append(el("div", { class: "card sec" },
    el("div", { class: "card-cab" }, el("h2", {}, "Abrir un recurso por su identificador"), el("span", { class: "muted" }, "El motor evalúa la solicitud aunque el recurso no aparezca en la lista")),
    el("form", { class: "filtros", onsubmit: e => { e.preventDefault(); if (idInput.value.trim()) location.hash = `#/recursos/${encodeURIComponent(idInput.value.trim().toUpperCase())}`; } },
      el("label", {}, "Identificador", idInput), el("button", { class: "btn primario", type: "submit" }, "Abrir"))));

  const filtrados = visibles.filter(r =>
    (!ui.q || (r.id + r.nombre).toLowerCase().includes(ui.q.toLowerCase())) && (!ui.tipo || r.tipo === ui.tipo) &&
    (!ui.depto || r.departamento === ui.depto) && (!ui.clas || r.clasificacion === ui.clas) && (!ui.vlan || String(r.vlan) === ui.vlan));

  const tabla = el("div", { class: "card" },
    el("div", { class: "card-cab" }, el("h2", {}, "Inventario de recursos"), el("span", { class: "muted" }, `${filtrados.length} visibles de ${getEstado().resources.length} registrados`)),
    el("div", { class: "filtros" },
      el("label", {}, "Buscar", el("input", { type: "search", id: "qr", value: ui.q, placeholder: "ID o nombre", oninput: e => { ui.q = e.target.value; pintar(); document.getElementById("qr")?.focus(); } })),
      el("label", {}, "Tipo", el("select", { onchange: e => { ui.tipo = e.target.value; pintar(); } }, opts(Object.entries(rec.TIPOS), ui.tipo, "Todos"))),
      el("label", {}, "Departamento", el("select", { onchange: e => { ui.depto = e.target.value; pintar(); } }, opts(DEPARTAMENTOS.map(d => [d, d]), ui.depto, "Todos"))),
      el("label", {}, "Clasificación", el("select", { onchange: e => { ui.clas = e.target.value; pintar(); } }, opts(rec.CLASIFICACIONES.map(c => [c, c]), ui.clas, "Todas"))),
      el("label", {}, "VLAN", el("select", { onchange: e => { ui.vlan = e.target.value; pintar(); } }, opts(rec.VLAN_IDS.map(v => [String(v), `VLAN ${v}`]), ui.vlan, "Todas")))),
    visibles.length === 0
      ? tarjetaDecision(evaluar({ sujeto: actor, recursoId: "R-LAB-01", operacion: "consultar" }), "recursos:consultar")
      : el("div", { class: "tabla-wrap" }, el("table", {},
        el("thead", {}, el("tr", {}, ["ID", "Recurso", "Tipo", "Departamento", "Clasificación", "VLAN", "Estado", "Relación", ""].map(h => el("th", {}, h)))),
        el("tbody", {}, filtrados.map(r => {
          const rel = rec.relacionDe(r.id);
          return el("tr", {},
            el("td", {}, tag(r.id)), el("td", {}, el("strong", {}, r.nombre)), el("td", {}, rec.TIPOS[r.tipo] ?? r.tipo),
            el("td", {}, r.departamento), el("td", {}, el("span", { class: `tag neutro clas-${r.clasificacion.split(" ")[0].toLowerCase()}` }, r.clasificacion)),
            el("td", {}, tag(`VLAN ${r.vlan}`)),
            el("td", {}, el("span", { class: `pill ${r.estado === "operativo" ? "activo" : "mant"}` }, r.estado === "operativo" ? "Operativo" : "Mantenimiento")),
            el("td", { class: "muted" }, rel ? `${rel.relacion} · ${rel.nombre}` : "—"),
            el("td", {}, el("a", { class: "btn mini", href: `#/recursos/${r.id}` }, "Ver detalle")));
        })))));

  main.append(puedeCrear || ui.pruebaNegativa ? el("div", { class: "grid g-2 mt" }, tabla, formAlta()) : el("div", { class: "mt" }, tabla));

  function formAlta() {
    const f = {
      id: el("input", { placeholder: "R-LAB-02", class: "mono", maxlength: 22 }),
      nombre: el("input", { placeholder: "Nombre del recurso", maxlength: 60 }),
      tipo: el("select", {}, opts(Object.entries(rec.TIPOS), "equipo")),
      departamento: el("select", {}, opts(DEPARTAMENTOS.map(d => [d, d]), "Computación")),
      clasificacion: el("select", {}, opts(rec.CLASIFICACIONES.map(c => [c, c]), "Interna")),
      vlan: el("select", {}, opts(rec.VLAN_IDS.map(v => [String(v), `VLAN ${v}`]), "30")),
      responsable: el("select", {}, opts(getEstado().users.filter(u => ["profesor", "tecnico"].includes(u.rol)).map(u => [u.id, `${u.id} · ${u.nombre}`]), "", "Sin responsable"))
    };
    return el("div", { class: "grid" },
      ui.resultado && !param ? el("div", { class: "card" }, el("h2", {}, "Última decisión del motor"), tarjetaDecision(ui.resultado)) : null,
      el("div", { class: "card" },
        el("div", { class: "card-cab" }, el("h2", {}, "Registrar recurso"), el("span", { class: "muted mono" }, "recursos:crear")),
        el("form", { class: "form", onsubmit: async e => {
          e.preventDefault();
          const datos = Object.fromEntries(Object.entries(f).map(([k, n]) => [k, n.value.trim()]));
          datos.id = datos.id.toUpperCase();
          const res = await rec.registrarRecurso(actor, datos);
          ui.resultado = res.r;
          if (res.errores?.length) aviso(res.errores.join(" "), "bad");
          else aviso(res.r.decision === "PERMITIDO" ? `Recurso ${datos.id} registrado` : `DENEGADO · ${res.r.regla}`, res.r.decision === "PERMITIDO" ? "ok" : "bad");
          pintar();
        } },
          el("div", { class: "form-fila" }, el("label", {}, "Identificador", f.id), el("label", {}, "Nombre", f.nombre)),
          el("div", { class: "form-fila" }, el("label", {}, "Tipo", f.tipo), el("label", {}, "Departamento", f.departamento)),
          el("div", { class: "form-fila" }, el("label", {}, "Clasificación", f.clasificacion), el("label", {}, "VLAN", f.vlan)),
          el("label", {}, "Responsable / asignado (relación ReBAC)", f.responsable),
          el("button", { class: "btn primario", type: "submit" }, "Registrar recurso"))));
  }

  function detalle() {
    const r = buscarRecurso(param, getEstado());
    const volver = el("a", { class: "btn", href: "#/recursos" }, "← Volver a Recursos");
    const decision = ui.resultado;
    if (!r || decision?.decision !== "PERMITIDO") {
      main.append(el("div", { class: "card" },
        el("div", { class: "card-cab" }, el("h2", {}, "Solicitud de acceso por identificador"), tag(param)),
        el("p", { class: "muted" }, `Identidad: ${actor.id} · ${nombreRol(actor.rol)} — operación: consultar`),
        decision ? tarjetaDecision(decision) : null,
        decision?.adicionales?.length ? el("p", { class: "muted" }, "Otras reglas incumplidas: ", decision.adicionales.join(" · ")) : null,
        el("p", {}, "El acceso no se concede por conocer la dirección o el identificador del recurso; la decisión quedó registrada en auditoría."),
        volver));
      return;
    }
    const rel = rec.relacionDe(r.id);
    const ops = operacionesDe(r);
    main.append(el("div", { class: "grid g-2" },
      el("div", { class: "card" },
        el("div", { class: "card-cab" }, el("h2", {}, r.nombre), tag(r.id)),
        el("table", {}, el("tbody", {},
          [["Tipo", rec.TIPOS[r.tipo] ?? r.tipo], ["Departamento", r.departamento], ["Clasificación", r.clasificacion],
           ["Segmento", `VLAN ${r.vlan}`], ["Estado", r.estado ?? "—"], ["Relación ReBAC", rel ? `⟨${rel.sujeto}, ${rel.relacion}, ${r.id}⟩ · ${rel.nombre}` : "Sin responsable asignado"]]
            .map(([k, v]) => el("tr", {}, el("th", {}, k), el("td", {}, v))))),
        el("br"), volver),
      el("div", { class: "grid" },
        el("div", { class: "card sec" },
          el("h2", {}, "Permisos efectivos para su identidad"),
          el("p", { class: "muted" }, `${actor.id} · ${nombreRol(actor.rol)} — evaluados ahora por el motor`),
          el("table", {}, el("tbody", {}, ops.map(op => {
            const d = evaluar({ sujeto: actor, recursoId: r.id, operacion: op });
            return el("tr", {}, el("td", { class: "mono" }, op), el("td", {}, estadoDecision(d.decision)), el("td", {}, tag(d.regla)),
              op === "modificar" && (d.decision === "PERMITIDO" || ui.pruebaNegativa)
                ? el("td", {}, el("button", { class: "btn mini", onclick: async () => {
                  const res = await rec.cambiarEstadoRecurso(actor, r.id);
                  ui.resultadoOp = res.r;
                  aviso(res.r.decision === "PERMITIDO" ? "Estado del recurso actualizado" : `DENEGADO · ${res.r.regla}: ${res.r.motivo}`, res.r.decision === "PERMITIDO" ? "ok" : "bad");
                  pintar();
                } }, "Cambiar estado"))
                : el("td", {}));
          })))),
        ui.resultadoOp ? el("div", { class: "card" }, el("h2", {}, "Resultado de la operación"), tarjetaDecision(ui.resultadoOp)) : null,
        el("div", { class: "card" }, el("h2", {}, "Decisión de consulta"), tarjetaDecision(decision)))));
  }
}
