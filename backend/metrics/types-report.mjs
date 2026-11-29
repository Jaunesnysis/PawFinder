// TypeScript tipų patikra paprastam JS (checkJs + strictNullChecks).
// Rodo tik analizuojamos apimties failų klaidas (Users / Achievements / Reservations
// patenka į tsc per importus, bet čia nefiltruojami).
// Naudojimas: node metrics/types-report.mjs
import { spawnSync } from "node:child_process";
import { analyzedFiles } from "./files.mjs";

const inScope = new Set(analyzedFiles());
const out = spawnSync("npx", ["tsc", "-p", "tsconfig.static.json", "--pretty", "false"], {
  encoding: "utf8",
  shell: process.platform === "win32",
}).stdout;

const errors = out
  .split(/\r?\n/)
  .map((l) => l.match(/^(.+?)\((\d+),(\d+)\): error (TS\d+): (.*)$/))
  .filter(Boolean)
  .map(([, file, line, , code, message]) => ({ file: file.replaceAll("\\", "/"), line: Number(line), code, message }))
  .filter((e) => inScope.has(e.file));

console.table(errors.map((e) => ({ location: `${e.file}:${e.line}`, code: e.code, message: e.message.slice(0, 70) })));
console.log({ typeErrors: errors.length });
