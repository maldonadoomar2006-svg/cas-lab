/**
 * dispositivos.js — Vista "Dispositivos": representación y administración de dispositivos IoT (RF09).
 * Muestra el resultado de cada operación y la registra en auditoría.
 */
import { el, tag, limpiar, tarjetaDecision, estadoDecision, aviso, fechaCorta, icono } from "../ui/dom.js";
import { getEstado } from "../core/store.js";
import { listar } from "../core/audit.js";
import { ROLES, permisoDe, nombreRol } from "../core/rbac.js";
import * as dev from "../modules/dispositivos.js";

const ui = { resultado: null, evento: null, titulo: "", pruebaNegativa: false, pruebas: {} };
const TIPO = { cerradura: "Cerradura electrónica", sensor: "Sensor de acceso", monitoreo: "Equipo de monitoreo" };
const ICONO = { cerradura: "candado", sensor: "red", monitoreo: "auditoria" };

export function renderDispositivos(main, { actor }) {
  const pintar = () => { limpiar(main); construir(main, actor, pintar); };
  pintar();
}

function construir(main, actor, pintar) {
  const puedeAdmin = !!permisoDe(actor.rol, "dispositivos:administrar") || ui.pruebaNegativa;
  const soloEstado = actor.rol === "tecnico" && !ui.pruebaNegativa;
  const ejecutar = async (titulo, promesa) => {
    const res = await promesa;
    ui.resultado = res.r; ui.evento = res.evento; ui.titulo = titulo;
    aviso(`${res.r.decision} · ${res.r.regla}${res.evento ? ` · evento ${res.evento}` : ""}`, res.r.decision === "PERMITIDO" ? "ok" : "bad");
    pintar();
  };

  main.append(el("div", { class: "cabecera" },
    el("div", {}, el("h1", {}, "Dispositivos"), el("p", { class: "muted" }, "Simulación de dispositivos IoT del laboratorio · segmento VLAN 40")),
    el("div", { class: "chips" },
      el("span", { class: "aviso-sim" }, "Dispositivos simulados · cada operación se registra"),
      el("label", { class: "interruptor" }, el("input", { type: "checkbox", checked: ui.pruebaNegativa, onchange: e => { ui.pruebaNegativa = e.target.checked; pintar(); } }), "Prueba negativa"))));

  // ---------- Tarjetas de dispositivos ----------
  main.append(el("div", { class: "grid g-3" }, getEstado().devices.map(d => {
    const roles = el("div", { class: "roles-check" }, Object.entries(ROLES).map(([k, v]) =>
      el("label", { class: "interruptor" }, el("input", { type: "checkbox", value: k, checked: d.rolesPermitidos.includes(k), disabled: !puedeAdmin || soloEstado }), v.nombre)));
    return el("div", { class: `card dispositivo ${d.estado}` },
      el("div", { class: "card-cab" },
        el("div", { class: "dev-titulo" }, el("span", { class: "dev-ico" }, icono(ICONO[d.tipo], 22)), el("div", {}, el("h2", {}, TIPO[d.tipo]), el("span", { class: "muted" }, d.nombre))),
        tag(d.id)),
      el("table", { class: "ficha" }, el("tbody", {},
        [["Tipo", TIPO[d.tipo]], ["Ubicación", d.ubicacion],
         ["Estado", el("span", { class: `pill ${d.estado === "habilitado" ? "activo" : "deshabilitado"}` }, d.estado === "habilitado" ? "Habilitado" : "Deshabilitado")],
         ["Confianza", el("span", { class: `pill ${d.confiable ? "activo" : "deshabilitado"}` }, d.confiable ? "Confiable" : "No confiable")],
         ["Nivel de acceso", tag(d.nivelAcceso, "neutro")], ["Segmento", tag(`VLAN ${d.vlan}`)],
         ["Permisos asociados", el("span", {}, d.rolesPermitidos.map(r => el("span", { class: "tag rol" }, ROLES[r]?.nombre ?? r)))],
         ["Última actividad", d.ultimaActividad ? `${d.ultimaActividad.accion} · ${d.ultimaActividad.por} · ${fechaCorta(d.ultimaActividad.fecha)}` : "—"]]
          .map(([k, v]) => el("tr", {}, el("th", {}, k), el("td", {}, v))))),
      el("div", { class: "filtros mt" },
        el("button", { class: "btn primario", onclick: () => ejecutar(`${dev.ACCION[d.tipo]} · ${d.id}`, dev.operar(actor, d.id)) }, dev.ACCION[d.tipo]),
        puedeAdmin || actor.rol === "tecnico" ? el("button", { class: "btn", onclick: () => ejecutar(`Evento IoT de ${d.id} → R-SRV-IOT`, dev.emitirEvento(actor, d.id)) }, "Simular evento") : null),
      puedeAdmin || actor.rol === "tecnico" ? el("div", { class: "admin-dev" },
        el("p", { class: "muted mono" }, "dispositivos:administrar"),
        el("div", { class: "filtros" },
          el("button", { class: "btn mini", onclick: () => ejecutar(`Cambiar estado · ${d.id}`, dev.cambiarEstado(actor, d.id)) }, d.estado === "habilitado" ? "Deshabilitar" : "Habilitar"),
          !soloEstado ? el("button", { class: "btn mini", onclick: () => ejecutar(`Cambiar confianza · ${d.id}`, dev.cambiarConfianza(actor, d.id)) }, d.confiable ? "Marcar no confiable" : "Marcar confiable") : null),
        !soloEstado ? el("div", {}, el("p", { class: "muted" }, "Roles autorizados a operar:"), roles,
          el("button", { class: "btn mini", onclick: () => ejecutar(`Modificar permisos · ${d.id}`, dev.modificarPermisos(actor, d.id, [...roles.querySelectorAll("input:checked")].map(i => i.value))) }, "Guardar permisos")) : null) : null);
  })));

  // ---------- Resultado ----------
  main.append(el("div", { class: "grid g-2 mt" },
    ui.resultado ? el("div", { class: "card" },
      el("div", { class: "card-cab" }, el("h2", {}, "Resultado de la operación"), ui.evento ? el("span", {}, "Evento registrado ", tag(ui.evento)) : null),
      el("p", { class: "muted" }, ui.titulo), tarjetaDecision(ui.resultado))
      : el("div", { class: "card sec" }, el("h2", {}, "Resultado de la operación"), el("p", { class: "muted" }, "Ejecute una operación sobre un dispositivo para ver la decisión del motor.")),
    el("div", { class: "card sec" }, el("h2", {}, "Reglas aplicadas a dispositivos"),
      el("ul", { class: "perm-lista" }, [
        ["DEV-01", "Un dispositivo deshabilitado no puede operarse"], ["DEV-02", "Solo los roles en «permisos asociados» pueden operarlo"],
        ["ABAC-03", "Un dispositivo deshabilitado no puede actuar como sujeto"], ["ABAC-04", "Un dispositivo no confiable no opera sobre recursos restringidos"],
        ["ESTADO", "El técnico solo cambia el estado operativo; no los permisos"], ["ACL-02", "La VLAN 40 (IoT) no inicia conexiones hacia la VLAN 10"]]
        .map(([r, t]) => el("li", {}, tag(r), el("span", {}, t)))))));

  // ---------- Pruebas mínimas (solo administrador: IOT-4 aplica un cambio real) ----------
  if (permisoDe(actor.rol, "politicas:modificar")) main.append(tarjetaPruebas());
  function tarjetaPruebas() {
  const filas = dev.PRUEBAS_IOT.filter(p => ui.pruebas[p.id]);
  return el("div", { class: "card mt" },
    el("div", { class: "card-cab" },
      el("div", {}, el("h2", {}, "Pruebas de la simulación IoT"), el("p", { class: "muted" }, "Las cinco pruebas mínimas de la sección 7.7. Fecha fija: lunes 10:00.")),
      el("button", { class: "btn primario", onclick: async () => { for (const p of dev.PRUEBAS_IOT) { const res = await p.ejecutar(actor); ui.pruebas[p.id] = { ...res, ok: res.r.decision === p.esperado }; } aviso("Pruebas IoT ejecutadas", "ok"); pintar(); } }, "Ejecutar las 5 pruebas")),
    el("div", { class: "preset-grid" }, dev.PRUEBAS_IOT.map(p => el("button", { class: "btn preset", onclick: async () => { const res = await p.ejecutar(actor); ui.pruebas[p.id] = { ...res, ok: res.r.decision === p.esperado }; pintar(); } },
      el("span", {}, el("strong", {}, p.id), " · ", p.texto), el("span", { class: "muted mono" }, p.detalle),
      el("span", { class: `esp ${p.esperado === "PERMITIDO" ? "ok" : "bad"}` }, `Esperado: ${p.esperado}`)))),
    filas.length ? el("div", { class: "tabla-wrap mt" }, el("table", {},
      el("thead", {}, el("tr", {}, ["Prueba", "Escenario", "Esperado", "Obtenido", "Regla", "Explicación", "Evento", "✓"].map(h => el("th", {}, h)))),
      el("tbody", {}, filas.map(p => { const x = ui.pruebas[p.id]; return el("tr", {},
        el("td", {}, tag(p.id)), el("td", {}, p.texto), el("td", { class: "mono" }, p.esperado), el("td", {}, estadoDecision(x.r.decision)),
        el("td", {}, tag(x.r.regla)), el("td", { class: "muted" }, x.r.motivo), el("td", {}, x.evento ? tag(x.evento) : "—"),
        el("td", { class: `coincide ${x.ok ? "si" : "no"}` }, x.ok ? "✓" : "✕")); })))) : null);
  }

  // ---------- Eventos de dispositivos ----------
  // Quien no puede consultar la auditoría solo ve sus propios eventos.
  const verTodo = !!permisoDe(actor.rol, "auditoria:consultar");
  const eventos = listar().filter(e => (e.tipo === "DISPOSITIVO" || e.recurso.startsWith("D-") || e.actorId.startsWith("D-")) && (verTodo || e.actorId === actor.id)).slice(-10).reverse();
  main.append(el("div", { class: "card mt" },
    el("div", { class: "card-cab" }, el("h2", {}, "Eventos recientes de dispositivos"), el("a", { class: "btn mini", href: "#/auditoria" }, "Ver auditoría")),
    eventos.length === 0 ? el("p", { class: "muted" }, "Sin eventos todavía.") :
      el("div", { class: "tabla-wrap" }, el("table", { class: "hist" },
        el("thead", {}, el("tr", {}, ["Evento", "Fecha", "Identidad", "Dispositivo / recurso", "Operación", "Resultado", "Regla"].map(h => el("th", {}, h)))),
        el("tbody", {}, eventos.map(e => el("tr", {}, el("td", {}, tag(e.id)), el("td", { class: "mono" }, fechaCorta(e.fecha)),
          el("td", {}, tag(e.actorId), " ", el("span", { class: "muted" }, e.actorRol === "iot" ? nombreRol("iot") : "")), el("td", {}, tag(e.recurso)),
          el("td", { class: "mono" }, e.operacion), el("td", {}, e.resultado === "INFO" ? "—" : estadoDecision(e.resultado)), el("td", {}, tag(e.regla)))))))));
}
