/**
 * dom.js — Utilidades de interfaz. Todo el texto se inserta con textContent
 * (nunca innerHTML con datos), lo que previene XSS (amenaza A9).
 */
export function el(tag, attrs = {}, ...hijos) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") n.className = v;
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
    else if (k === "dataset") Object.assign(n.dataset, v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  for (const h of hijos.flat()) {
    if (h === null || h === undefined || h === false) continue;
    n.append(h instanceof Node ? h : document.createTextNode(String(h)));
  }
  return n;
}

export const limpiar = nodo => { while (nodo.firstChild) nodo.firstChild.remove(); };

const SVG = "http://www.w3.org/2000/svg";
const ICONOS = {
  panel: "M3 13h8V3H3zm10 8h8V11h-8zM3 21h8v-6H3zm10-18v6h8V3z",
  usuarios: "M16 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4zm-8 0a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm0 2c-2.7 0-6 1.3-6 4v2h8v-2c0-1.1.4-2.1 1.2-2.9A9 9 0 0 0 8 13zm8 0c-3 0-7 1.5-7 4.5V20h14v-2.5c0-3-4-4.5-7-4.5z",
  recursos: "M4 5h16v10H4zm-2 12h20v2H2zM6 7v6h12V7z",
  politicas: "M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5zm-1 14-4-4 1.4-1.4L11 13.2l4.6-4.6L17 10z",
  solicitudes: "M4 4h16v12H5.2L4 17.2zm3 4v2h10V8zm0 4v2h7v-2z",
  auditoria: "M13 3a9 9 0 1 0 9 9h-2a7 7 0 1 1-7-7zm-1 5v5l4.3 2.5.7-1.2-3.5-2.1V8zM21 3l-5 5h5z",
  red: "M10 2h4v4h-1v3h6v4h1v4h-4v-4h1v-2H7v2h1v4H4v-4h1V9h6V6h-1z",
  dispositivos: "M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm5 15a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM8 5v9h8V5z",
  salir: "M10 17l1.4-1.4L8.8 13H20v-2H8.8l2.6-2.6L10 7l-5 5zM4 3h8v2H4v14h8v2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z",
  candado: "M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 0 1 6 0v3z"
};
export function icono(nombre, tam = 18) {
  const s = document.createElementNS(SVG, "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", tam); s.setAttribute("height", tam);
  s.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(SVG, "path");
  p.setAttribute("d", ICONOS[nombre] ?? ICONOS.panel); p.setAttribute("fill", "currentColor");
  s.append(p);
  return s;
}

/** Insignia monoespaciada para IDs, VLAN y reglas. */
export const tag = (texto, variante = "") => el("span", { class: `tag ${variante}` }, texto);

/** Estado PERMITIDO / DENEGADO inequívoco: color + ícono + texto. */
export function estadoDecision(decision) {
  const ok = decision === "PERMITIDO";
  return el("span", { class: `decision ${ok ? "ok" : "bad"}` }, ok ? "✓ PERMITIDO" : "✕ DENEGADO");
}

/** Tarjeta con el resultado de una evaluación del motor. */
export function tarjetaDecision(r, titulo = "Resultado de la autorización") {
  const ok = r.decision === "PERMITIDO";
  return el("div", { class: `resultado ${ok ? "ok" : "bad"}`, role: "status" },
    el("div", { class: "resultado-cab" }, estadoDecision(r.decision), el("span", { class: "muted" }, titulo)),
    el("p", {}, el("strong", {}, "Regla: "), tag(r.regla), " ", r.motivo),
    r.cadena?.length ? el("p", { class: "cadena mono" }, r.cadena.join("  →  ")) : null
  );
}

let toastTimer;
export function aviso(texto, tipo = "info") {
  let t = document.getElementById("toast");
  if (!t) { t = el("div", { id: "toast", role: "alert" }); document.body.append(t); }
  t.className = `toast ${tipo}`; t.textContent = texto; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 4200);
}

export const fechaCorta = iso => new Date(iso).toLocaleString("es-MX", { dateStyle: "short", timeStyle: "medium" });
