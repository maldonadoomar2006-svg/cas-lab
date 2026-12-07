// Pruebas automáticas del motor sin navegador.
// Ejecutar desde la carpeta del proyecto:  node tests/motor.test.mjs
import { decidir, buscarSujeto } from "../src/js/core/policy-engine.js";
import { SEED } from "../src/js/data/seed.js";
import { CASOS, NEGATIVOS } from "../src/js/data/casos-prueba.js";

let fallos = 0;
for (const c of [...CASOS, ...NEGATIVOS]) {
  const r = decidir({
    sujeto: c.sujeto ? buscarSujeto(c.sujeto, SEED) : null, recursoId: c.recurso, operacion: c.operacion,
    permiso: c.permiso, fecha: c.fecha, rolNuevo: c.rolNuevo, detalle: c.detalle, contexto: c.contexto
  }, SEED);
  const ok = r.decision === c.esperado;
  if (!ok) fallos++;
  console.log(`${ok ? "✓" : "✗"} ${c.id.padEnd(4)} ${r.decision.padEnd(9)} ${r.regla.padEnd(12)} ${c.escenario}`);
}
console.log(`\n${CASOS.length + NEGATIVOS.length - fallos}/${CASOS.length + NEGATIVOS.length} pruebas con el resultado esperado`);
process.exit(fallos ? 1 : 0);
