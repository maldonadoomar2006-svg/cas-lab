/**
 * politicas.js — Vista "Políticas": visualización y administración de reglas (RF04).
 * Consultar: admin, profesor y auditor. Modificar: solo admin (validado por el motor).
 */
import { el, tag, limpiar, tarjetaDecision, aviso } from "../ui/dom.js";
import { evaluar, evaluarYRegistrar } from "../core/engine.js";
import { getEstado } from "../core/store.js";
import { ROLES, PERMISOS, MATRIZ, permisoDe } from "../core/rbac.js";
import * as pol from "../modules/politicas.js";

const ui = { registrado: false, resultado: null, pruebaNegativa: false };
const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
window.addEventListener("hashchange", () => { if (!location.hash.includes("politicas")) ui.registrado = false; });

export async function renderPoliticas(main, { actor }) {
  if (!ui.registrado) {
    ui.consulta = await evaluarYRegistrar({ sujeto: actor, recursoId: "SYS-POLICIES", operacion: "consultar" }, { tipo: "ACCESO" });
    ui.registrado = true;
  }
  const pintar = () => { limpiar(main); construir(main, actor, pintar); };
  pintar();
}

function construir(main, actor, pintar) {
  const puedeModificar = !!permisoDe(actor.rol, "politicas:modificar");
  const admin = puedeModificar || ui.pruebaNegativa;
  const ejecutar = async (promesa, ok) => {
    const res = await promesa;
    ui.resultado = res.r;
    if (res.errores?.length) aviso(res.errores.join(" "), "bad");
    else aviso(res.r.decision === "PERMITIDO" ? ok : `DENEGADO · ${res.r.regla}: ${res.r.motivo}`, res.r.decision === "PERMITIDO" ? "ok" : "bad");
    pintar();
  };

  main.append(el("div", { class: "cabecera" },
    el("div", {}, el("h1", {}, "Políticas"), el("p", { class: "muted" }, "Reglas RBAC, ABAC y ReBAC que utiliza el motor de autorización")),
    el("div", { class: "chips" },
      el("span", { class: "aviso-sim" }, puedeModificar ? "Modo administración" : "Modo solo lectura"),
      el("label", { class: "interruptor" }, el("input", { type: "checkbox", checked: ui.pruebaNegativa, onchange: e => { ui.pruebaNegativa = e.target.checked; pintar(); } }), "Prueba negativa"))));

  if (evaluar({ sujeto: actor, recursoId: "SYS-POLICIES", operacion: "consultar" }).decision !== "PERMITIDO") {
    main.append(el("div", { class: "card" }, el("h2", {}, "Acceso a la vista Políticas"), tarjetaDecision(ui.consulta ?? evaluar({ sujeto: actor, recursoId: "SYS-POLICIES", operacion: "consultar" }), "politicas:consultar")));
    return;
  }

  // ---------- Mecanismo de combinación ----------
  main.append(el("div", { class: "grid g-2" },
    el("div", { class: "card hero" },
      el("h2", {}, "Cómo se combinan las reglas"),
      el("p", {}, "PERMITIDO ⇔ RBAC concede el permiso ∧ (si es condicionado, existe la relación ReBAC) ∧ ninguna regla ABAC o ACL deniega."),
      el("p", { class: "mono" }, "AUTH → ABAC-03 → RES → SEC → RBAC → ReBAC → ABAC → ACL"),
      el("p", { class: "muted" }, "Denegación prioritaria: la primera regla que deniega es la decisiva. Sin regla que permita → denegar por defecto (RBAC-00 / ACL-00).")),
    ui.resultado ? el("div", { class: "card" }, el("h2", {}, "Última decisión del motor"), tarjetaDecision(ui.resultado))
      : el("div", { class: "card sec" }, el("h2", {}, "Modificación de políticas"), el("p", {}, "Solo el rol Administrador puede modificar políticas (permiso ", tag("politicas:modificar"), "). Cada cambio se registra en auditoría con su valor anterior y nuevo."))));

  // ---------- ABAC ----------
  const p = getEstado().politicas;
  main.append(el("div", { class: "card mt" },
    el("div", { class: "card-cab" }, el("h2", {}, "Políticas basadas en atributos (ABAC)"), el("span", { class: "muted" }, `${Object.values(p).filter(x => x.activa).length} de ${Object.keys(p).length} activas`)),
    el("div", { class: "tabla-wrap" }, el("table", {},
      el("thead", {}, el("tr", {}, ["Regla", "Atributo", "Descripción", "Estado", admin ? "Acción" : null].filter(Boolean).map(h => el("th", {}, h)))),
      el("tbody", {}, Object.entries(p).map(([id, x]) => el("tr", {},
        el("td", {}, tag(id)), el("td", {}, el("strong", {}, x.nombre)), el("td", {}, x.descripcion, x.bloqueada ? el("div", { class: "muted" }, "Control base: no puede desactivarse.") : null),
        el("td", {}, el("span", { class: `pill ${x.activa ? "activo" : "deshabilitado"}` }, x.activa ? "Activa" : "Inactiva")),
        admin ? el("td", {}, x.bloqueada ? el("span", { class: "muted" }, "—") : el("button", { class: "btn mini", onclick: () => ejecutar(pol.alternarPolitica(actor, id), `${id} actualizada`) }, x.activa ? "Desactivar" : "Activar")) : null)))))));

  // ---------- Horarios ABAC-02 ----------
  const horarios = p["ABAC-02"].horarios;
  main.append(el("div", { class: "card mt" },
    el("div", { class: "card-cab" }, el("h2", {}, "ABAC-02 · Horarios autorizados por rol"), tag("ABAC-02")),
    el("div", { class: "tabla-wrap" }, el("table", {},
      el("thead", {}, el("tr", {}, ["Rol", "Días", "Inicio", "Fin", "Operaciones sujetas a horario", admin ? "" : null].filter(x => x !== null).map(h => el("th", {}, h)))),
      el("tbody", {}, Object.entries(horarios).map(([rol, h]) => {
        const ini = el("input", { type: "time", value: h.inicio, disabled: !admin });
        const fin = el("input", { type: "time", value: h.fin, disabled: !admin });
        return el("tr", {}, el("td", {}, el("span", { class: "tag rol" }, ROLES[rol].nombre)), el("td", { class: "mono" }, h.dias.map(d => DIAS[d]).join(" ")),
          el("td", {}, ini), el("td", {}, fin), el("td", {}, h.permisos.map(x => tag(x))),
          admin ? el("td", {}, el("button", { class: "btn mini", onclick: () => ejecutar(pol.modificarHorario(actor, rol, ini.value, fin.value), "Horario actualizado") }, "Guardar")) : null);
      }))))));

  // ---------- ReBAC ----------
  const s = getEstado();
  const fSuj = el("select", {}, s.users.map(u => el("option", { value: u.id }, `${u.id} · ${u.nombre}`)));
  const fRel = el("select", {}, Object.keys(pol.RELACIONES).map(r => el("option", { value: r }, r)));
  const fObj = el("select", {}, s.resources.map(r => el("option", { value: r.id }, r.id)));
  main.append(el("div", { class: "grid g-2 mt" },
    el("div", { class: "card" },
      el("div", { class: "card-cab" }, el("h2", {}, "Relaciones ReBAC ⟨sujeto, relación, objeto⟩"), el("span", { class: "muted" }, `${s.relations.length} tuplas`)),
      el("table", {}, el("thead", {}, el("tr", {}, ["Sujeto", "Relación", "Objeto", admin ? "" : null].filter(x => x !== null).map(h => el("th", {}, h)))),
        el("tbody", {}, s.relations.map(t => el("tr", {},
          el("td", {}, tag(t.sujeto), " ", el("span", { class: "muted" }, s.users.find(u => u.id === t.sujeto)?.nombre ?? "")),
          el("td", { class: "mono" }, t.relacion), el("td", {}, tag(t.objeto)),
          admin ? el("td", {}, el("button", { class: "btn mini peligro", onclick: () => ejecutar(pol.eliminarRelacion(actor, t), "Relación eliminada") }, "Quitar")) : null))))),
    el("div", { class: "grid" },
      el("div", { class: "card sec" }, el("h2", {}, "Reglas ReBAC"),
        el("ul", { class: "perm-lista" }, Object.entries(pol.RELACIONES).map(([k, v]) => el("li", {}, el("span", { class: "m cond" }, "◐"), el("span", {}, el("span", { class: "mono" }, k), " — ", v)))),
        el("p", { class: "muted" }, "Ejemplo: U-002 administra R-GRP-REDES-A (es responsable), pero no R-GRP-SO-B (su responsable es U-003).")),
      admin ? el("div", { class: "card" }, el("h2", {}, "Agregar relación"),
        el("div", { class: "form" }, el("label", {}, "Sujeto", fSuj), el("label", {}, "Relación", fRel), el("label", {}, "Objeto", fObj),
          el("button", { class: "btn primario", onclick: () => ejecutar(pol.agregarRelacion(actor, fSuj.value, fRel.value, fObj.value), "Relación agregada") }, "Agregar tupla"))) : null)));

  // ---------- RBAC ----------
  const roles = Object.keys(ROLES);
  main.append(el("div", { class: "card mt" },
    el("div", { class: "card-cab" }, el("h2", {}, "Matriz RBAC (Tabla VII)"), el("span", { class: "muted" }, "✓ concedido · ◐ condicionado · ✕ denegado")),
    el("div", { class: "tabla-wrap" }, el("table", {},
      el("thead", {}, el("tr", {}, el("th", {}, "Permiso"), roles.map(r => el("th", {}, ROLES[r].nombre)))),
      el("tbody", {}, Object.entries(PERMISOS).map(([perm, desc]) => el("tr", {},
        el("td", {}, desc, el("div", { class: "muted mono" }, perm)),
        roles.map(r => { const m = MATRIZ[r][perm]; return el("td", { class: "matriz-celda", title: m?.descripcion ?? "" }, el("span", { class: `m ${m ? m.tipo : "no"}` }, m ? (m.tipo === "full" ? "✓" : "◐") : "✕"), m?.tipo === "cond" ? el("span", { class: "muted mono" }, " " + m.condicion) : null); }))))))));
}
