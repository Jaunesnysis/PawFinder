// Visų pasirinktų metrikų momentinė nuotrauka (prieš / po pertvarkymo).
// Naudojimas: node metrics/summary.mjs before|after
//   -> metrics/results/<label>.json ir lentelė konsolėje
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { ESLint } from "eslint";
import { analyzedFiles } from "./files.mjs";
import { lcom4 } from "./cohesion.mjs";

const require = createRequire(import.meta.url);
const escomplex = require("typhonjs-escomplex");
const label = process.argv[2] ?? "snapshot";
const files = analyzedFiles();

// 1. Ciklomatinis ir kognityvinis sudėtingumas (ESLint + SonarJS)
const complexityLint = new ESLint({ overrideConfigFile: "eslint.complexity.config.mjs" });
const complexity = {};
for (const r of await complexityLint.lintFiles(files)) {
  const file = r.filePath.replace(process.cwd() + "/", "").replaceAll("\\", "/");
  const c = (complexity[file] = { ccSum: 0, ccMax: 0, cogSum: 0, cogMax: 0, ccFunctions: 0 });
  for (const m of r.messages) {
    if (m.ruleId === "complexity") {
      const v = Number(m.message.match(/complexity of (\d+)/)?.[1] ?? 0);
      c.ccSum += v;
      c.ccMax = Math.max(c.ccMax, v);
      c.ccFunctions += 1;
    } else if (m.ruleId === "sonarjs/cognitive-complexity") {
      const v = Number(m.message.match(/from (\d+) to/)?.[1] ?? 0);
      c.cogSum += v;
      c.cogMax = Math.max(c.cogMax, v);
    }
  }
}

// 2. Statinė analizė (ESLint recommended + SonarJS recommended)
const staticLint = new ESLint({ overrideConfigFile: "eslint.static.config.mjs" });
const staticFindings = {};
let staticTotal = 0;
for (const r of await staticLint.lintFiles(files)) {
  const file = r.filePath.replace(process.cwd() + "/", "").replaceAll("\\", "/");
  staticFindings[file] = r.messages.map((m) => `${m.line}: ${m.ruleId}`);
  staticTotal += r.messages.length;
}

// 3. TypeScript klaidos
const tsc = spawnSync("npx", ["tsc", "-p", "tsconfig.static.json", "--pretty", "false"], {
  encoding: "utf8",
  shell: process.platform === "win32",
}).stdout;
const typeErrors = tsc
  .split(/\r?\n/)
  .map((l) => l.match(/^(.+?)\((\d+),\d+\): error (TS\d+)/))
  .filter(Boolean)
  .filter(([, f]) => files.includes(f.replaceAll("\\", "/")))
  .map(([, f, line, code]) => `${f}:${line} ${code}`);

// 4. MI, SLOC, LCOM4
const perFile = files.map((file) => {
  const src = readFileSync(file, "utf8");
  const mi = escomplex.analyzeModule(src);
  const coh = lcom4(src);
  return {
    file,
    sloc: mi.aggregate.sloc.logical,
    physicalLines: src.split("\n").length,
    mi: Number(mi.maintainability.toFixed(2)),
    functions: coh.functions,
    lcom4: coh.lcom4,
    ...complexity[file],
    staticFindings: staticFindings[file]?.length ?? 0,
  };
});

const avgMI = perFile.reduce((s, r) => s + r.mi, 0) / perFile.length;
const snapshot = {
  label,
  date: new Date().toISOString(),
  summary: {
    files: perFile.length,
    averageMI: Number(avgMI.toFixed(2)),
    totalSloc: perFile.reduce((s, r) => s + r.sloc, 0),
    totalCC: perFile.reduce((s, r) => s + (r.ccSum ?? 0), 0),
    maxCC: Math.max(...perFile.map((r) => r.ccMax ?? 0)),
    staticFindings: staticTotal,
    typeErrors: typeErrors.length,
  },
  perFile,
  staticFindings,
  typeErrors,
};

mkdirSync("metrics/results", { recursive: true });
writeFileSync(`metrics/results/${label}.json`, JSON.stringify(snapshot, null, 2) + "\n");
console.table(
  perFile
    .filter((r) => /Animals\/(API|Application|Infrastructure)|recommendations\.controller|errors|Http/.test(r.file))
    .map(({ file, sloc, mi, functions, lcom4, ccSum, ccMax, cogMax, staticFindings }) => ({
      file: file.replace("src/Modules/", ""),
      sloc,
      mi,
      fn: functions,
      lcom4,
      ccSum,
      ccMax,
      cogMax,
      static: staticFindings,
    })),
);
console.log(snapshot.summary);
console.log("TS:", typeErrors);
