// Bendras analizuojamų failų sąrašas visiems metrikų skriptams.
// Apimtis tokia pati kaip 1 namų darbe: src/** ir server.js, be testų
// ir be Users / Achievements / Reservations modulių (juos analizuoja kita komanda).
// readdirSync({ recursive: true }) veikia nuo Node 18.17 / 20.1 (globSync – tik nuo Node 22).
import { readdirSync } from "node:fs";
import { join } from "node:path";

export const EXCLUDED = [
  /node_modules/,
  /\/tests\//,
  /\.test\.js$/,
  /src\/Modules\/Users\//,
  /src\/Modules\/Achievements\//,
  /src\/Modules\/Reservations\//,
];

function listJsFiles(dir) {
  return readdirSync(dir, { recursive: true })
    .map((f) => join(dir, String(f)))
    .filter((f) => f.endsWith(".js"));
}

export function analyzedFiles() {
  return [...listJsFiles("src"), "server.js"]
    .map((f) => f.replaceAll("\\", "/"))
    .filter((f) => !EXCLUDED.some((re) => re.test(f)))
    .sort();
}
