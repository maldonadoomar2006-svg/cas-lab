/** pendiente.js — Marcador temporal para vistas que se construyen en partes posteriores. */
import { el } from "../ui/dom.js";

export const renderPendiente = (titulo, parte) => (main) => {
  main.append(
    el("div", { class: "cabecera" }, el("div", {}, el("h1", {}, titulo), el("p", { class: "muted" }, `Vista en construcción · se implementa en la Parte ${parte}.`))),
    el("div", { class: "card sec" }, el("p", {}, "Esta sección forma parte de las 8 vistas requeridas y se completará en su etapa correspondiente.")));
};
