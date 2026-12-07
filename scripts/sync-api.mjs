// Copia el motor, el modelo RBAC y los datos semilla al API para que servidor y cliente
// evalúen con exactamente la misma lógica. Ejecutar: node scripts/sync-api.mjs
import { copyFileSync } from "node:fs";
const pares = [
  ["src/js/core/policy-engine.js", "api/src/shared/policy-engine.js"],
  ["src/js/core/rbac.js", "api/src/shared/rbac.js"],
  ["src/js/data/seed.js", "api/src/shared/seed.js"]
];
for (const [de, a] of pares) { copyFileSync(de, a); console.log(`✓ ${de} → ${a}`); }
