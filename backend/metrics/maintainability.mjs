// Prižiūrimumo indeksas (MI) su typhonjs-escomplex 0.1.0.
// Naudojimas: node metrics/maintainability.mjs [--json]
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { analyzedFiles } from "./files.mjs";

const require = createRequire(import.meta.url);
const escomplex = require("typhonjs-escomplex");

const rows = analyzedFiles().map((file) => {
  const report = escomplex.analyzeModule(readFileSync(file, "utf8"));
  return {
    file,
    mi: Number(report.maintainability.toFixed(2)),
    sloc: report.aggregate.sloc.logical,
    cyclomaticSum: report.methods.reduce((s, m) => s + m.cyclomatic, 0),
    functions: report.methods.length,
    avgEffort: Number(report.methodAverage.halstead.effort.toFixed(2)),
  };
});

const avg = rows.reduce((s, r) => s + r.mi, 0) / rows.length;
const summary = {
  files: rows.length,
  averageMI: Number(avg.toFixed(2)),
  averageMI100: Number(((avg * 100) / 171).toFixed(2)),
  lowestMI: Math.min(...rows.map((r) => r.mi)),
};

if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ summary, rows }, null, 2));
} else {
  console.table(rows.sort((a, b) => a.mi - b.mi));
  console.log(summary);
}
