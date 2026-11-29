# Kodo kokybės metrikos (2 ND)

Visos komandos paleidžiamos iš `backend/` katalogo (Windows: `npm.cmd run ...`).

| Komanda | Ką matuoja | Įrankis |
|---|---|---|
| `npm run test:unit` | vienetų testai (be DB integracinių) | Jest 30 |
| `npm run test:coverage` | testai + pertvarkomo kodo padengimas | Jest / Istanbul |
| `npm run metrics:complexity` | ciklomatinis ir kognityvinis sudėtingumas (funkcijų lygiu) | ESLint `complexity` + `sonarjs/cognitive-complexity` |
| `npm run metrics:maintainability` | MI, SLOC, CC suma failui | typhonjs-escomplex 0.1.0 |
| `npm run metrics:cohesion` | LCOM4 failui (`-- --groups` rodo funkcijų grupes) | savas skriptas (espree) |
| `npm run metrics:coupling` | Ca, Ce, I, ciklai, priklausomybės tarp modulių | dependency-cruiser 18.7.0 |
| `npm run lint:static` | statinės analizės radiniai | ESLint recommended + SonarJS recommended |
| `npm run metrics:types` | tipų klaidos paprastame JS | TypeScript 5.8 (checkJs, strictNullChecks) |
| `node metrics/summary.mjs <žymė>` | visos metrikos vienu kartu -> `metrics/results/<žymė>.json` | visi aukščiau |

Analizės apimtis tokia pati kaip 1 ND: `src/**` ir `server.js`, be testų ir be
Users / Achievements / Reservations modulių (`metrics/files.mjs`).

## Prieš / po palyginimas

```bash
git checkout 10742a5   # būsena prieš pertvarkymą (tik pridėti įrankiai)
node metrics/summary.mjs before
git checkout refactor/nd2
node metrics/summary.mjs after
```

Išsaugoti rezultatai: `metrics/results/before.json`, `after.json`,
`tests-before.txt`, `tests-after.txt`, `coverage-*.json`.
