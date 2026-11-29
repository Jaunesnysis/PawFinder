// Coupling: fan-in (Ca), fan-out (Ce), nestabilumas I = Ce / (Ca + Ce), ciklai.
// Grafą sudaro dependency-cruiser 18.7.0. Ce skaičiuojamas su npm paketais (kaip 1 ND),
// Ca – tik vidiniai failai. Papildomai išvedamos priklausomybės tarp Modules/* modulių.
// Naudojimas: node metrics/coupling.mjs [--json]
import { cruise } from "dependency-cruiser";
import { analyzedFiles } from "./files.mjs";

const inScope = new Set(analyzedFiles());
const result = await cruise(["server.js", "src"], {
  exclude: { path: "/tests/|\\.test\\.js$" },
  doNotFollow: { path: "node_modules" },
  validate: false,
  moduleSystems: ["cjs"],
});

const modules = result.output.modules;
const ca = new Map();
let edges = 0;
for (const m of modules) {
  for (const d of m.dependencies) {
    edges += 1;
    ca.set(d.resolved, (ca.get(d.resolved) ?? 0) + 1);
  }
}

const moduleOf = (p) => p.match(/src\/Modules\/([^/]+)\//)?.[1] ?? null;
const crossModule = [];
for (const m of modules) {
  for (const d of m.dependencies) {
    const from = moduleOf(m.source);
    const to = moduleOf(d.resolved);
    if (from && to && from !== to) crossModule.push(`${m.source} -> ${d.resolved}`);
  }
}

const rows = modules
  .filter((m) => inScope.has(m.source))
  .map((m) => {
    const ce = m.dependencies.length;
    const fanIn = ca.get(m.source) ?? 0;
    return {
      file: m.source,
      Ca: fanIn,
      Ce: ce,
      I: ce + fanIn === 0 ? "-" : `${Math.round((ce / (ce + fanIn)) * 100)} %`,
    };
  });

const summary = {
  modules: modules.length,
  dependencies: edges,
  cycles: modules.filter((m) => m.dependencies.some((d) => d.circular)).length,
  crossModuleDependencies: crossModule.length,
};

if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ summary, rows, crossModule }, null, 2));
} else {
  console.table(rows);
  console.log("Priklausomybės tarp modulių:");
  crossModule.forEach((e) => console.log("  " + e));
  console.log(summary);
}
