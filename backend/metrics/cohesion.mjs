// LCOM4, pritaikytas CommonJS moduliams (ne klasėms).
// Mazgai: aukščiausio lygio funkcijos ir Express maršrutų apdorojimo funkcijos.
// Dvi funkcijos sujungiamos, jei:
//   1) viena kviečia kitą;
//   2) abi naudoja tą patį modulio lygio kintamąjį;
//   3) abi kviečia tą pačią importuotą funkciją / klasę (pvz. petRepository.findPetById, new Pet).
// Bendros infrastruktūros kvietimai (db.query, express.Router, console, req/res) ignoruojami,
// kitaip visos funkcijos atrodytų susijusios ir LCOM4 visada būtų 1.
// LCOM4 = jungių komponenčių skaičius.
// Naudojimas: node metrics/cohesion.mjs [--json]
import { readFileSync } from "node:fs";
import * as espree from "espree";
import * as evk from "eslint-visitor-keys";
import { analyzedFiles } from "./files.mjs";

const IGNORED_KEYS = new Set(["db.query", "express.Router", "router", "app", "express"]);
const ROUTE_METHODS = new Set(["get", "post", "put", "patch", "delete", "use"]);

function walk(node, visit, parent = null) {
  if (!node || typeof node.type !== "string") return;
  visit(node, parent);
  for (const key of evk.KEYS[node.type] ?? []) {
    const child = node[key];
    if (Array.isArray(child)) child.forEach((c) => walk(c, visit, node));
    else walk(child, visit, node);
  }
}

const isFn = (n) =>
  n && ["ArrowFunctionExpression", "FunctionExpression", "FunctionDeclaration"].includes(n.type);

const isRequire = (n) =>
  n?.type === "CallExpression" && n.callee.type === "Identifier" && n.callee.name === "require";

// require("x") arba require("x").prop
const isImportInit = (n) => isRequire(n) || (n?.type === "MemberExpression" && isRequire(n.object));

export function lcom4(source) {
  const ast = espree.parse(source, { ecmaVersion: "latest", sourceType: "script", loc: true });

  const imports = new Set();
  const moduleVars = new Set();
  const functions = []; // { name, node }

  for (const stmt of ast.body) {
    if (stmt.type === "FunctionDeclaration") {
      functions.push({ name: stmt.id.name, node: stmt });
    } else if (stmt.type === "ClassDeclaration") {
      for (const m of stmt.body.body) {
        if (m.type === "MethodDefinition") functions.push({ name: `${stmt.id.name}.${m.key.name}`, node: m.value });
      }
    } else if (stmt.type === "VariableDeclaration") {
      for (const d of stmt.declarations) {
        if (isImportInit(d.init)) {
          if (d.id.type === "Identifier") imports.add(d.id.name);
          else if (d.id.type === "ObjectPattern") d.id.properties.forEach((p) => imports.add(p.value.name));
        } else if (isFn(d.init)) {
          functions.push({ name: d.id.name, node: d.init });
        } else if (d.id.type === "Identifier") {
          moduleVars.add(d.id.name);
        }
      }
    } else if (stmt.type === "ExpressionStatement" && stmt.expression.type === "CallExpression") {
      // router.get("/path", ...handlers)
      const { callee, arguments: args } = stmt.expression;
      if (
        callee.type === "MemberExpression" &&
        ["router", "app"].includes(callee.object.name) &&
        ROUTE_METHODS.has(callee.property.name)
      ) {
        // apdorojimo funkcija gali būti apgaubta, pvz. asyncRoute(async (req, res) => ..., opts)
        const candidates = args.flatMap((a) =>
          isFn(a) ? [a] : a.type === "CallExpression" ? a.arguments.filter(isFn) : [],
        );
        const handler = candidates[candidates.length - 1];
        if (handler) {
          const path = args[0]?.type === "Literal" ? args[0].value : "?";
          functions.push({ name: `${callee.property.name.toUpperCase()} ${path}`, node: handler });
        }
      }
    }
  }

  const fnNames = new Set(functions.map((f) => f.name));
  const keysByFn = functions.map(({ node }) => {
    const keys = new Set();
    walk(node.body, (n, parent) => {
      if (n.type === "MemberExpression" && n.object.type === "Identifier" && imports.has(n.object.name)) {
        keys.add(`${n.object.name}.${n.property.name ?? "?"}`);
      } else if (n.type === "Identifier") {
        // praleidžiame savybių pavadinimus (obj.prop) ir objektų raktus
        if (parent?.type === "MemberExpression" && parent.property === n && !parent.computed) return;
        if (parent?.type === "Property" && parent.key === n && !parent.computed) return;
        if (parent?.type === "MemberExpression" && parent.object === n && imports.has(n.name)) return;
        if (fnNames.has(n.name)) keys.add(`fn:${n.name}`);
        else if (moduleVars.has(n.name)) keys.add(`var:${n.name}`);
        else if (imports.has(n.name)) keys.add(n.name);
      }
    });
    return [...keys].filter((k) => !IGNORED_KEYS.has(k));
  });

  // union-find
  const parent = functions.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (a, b) => (parent[find(a)] = find(b));
  const owner = new Map();
  keysByFn.forEach((keys, i) => {
    for (const k of keys) {
      if (k.startsWith("fn:")) {
        const j = functions.findIndex((f) => f.name === k.slice(3));
        if (j >= 0) union(i, j);
        continue;
      }
      if (owner.has(k)) union(i, owner.get(k));
      else owner.set(k, i);
    }
  });

  const groups = new Map();
  functions.forEach((f, i) => {
    const root = find(i);
    groups.set(root, [...(groups.get(root) ?? []), f.name]);
  });

  return { functions: functions.length, lcom4: groups.size, groups: [...groups.values()] };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = analyzedFiles().map((file) => ({ file, ...lcom4(readFileSync(file, "utf8")) }));
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(rows, null, 2));
  } else {
    console.table(rows.map(({ file, functions, lcom4 }) => ({ file, functions, lcom4 })));
    const verbose = process.argv.includes("--groups");
    if (verbose) rows.forEach((r) => console.log(r.file, r.groups));
  }
}
