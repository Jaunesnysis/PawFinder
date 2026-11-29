// Bendras analizuojamų failų sąrašas visiems metrikų skriptams.
// Apimtis tokia pati kaip 1 namų darbe: src/** ir server.js, be testų
// ir be Users / Achievements / Reservations modulių (juos analizuoja kita komanda).
import { globSync } from "node:fs";

export const EXCLUDED = [
  /node_modules/,
  /\/tests\//,
  /\.test\.js$/,
  /src\/Modules\/Users\//,
  /src\/Modules\/Achievements\//,
  /src\/Modules\/Reservations\//,
];

export function analyzedFiles() {
  return [...globSync("src/**/*.js"), "server.js"]
    .map((f) => f.replaceAll("\\", "/"))
    .filter((f) => !EXCLUDED.some((re) => re.test(f)))
    .sort();
}
