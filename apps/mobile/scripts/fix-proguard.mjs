// Gli strumenti Android recenti (AGP 9) rifiutano `proguard-android.txt` nei build.gradle dei plugin: alcuni plugin
// (registratore, voto dello store, apertura file) lo usano ancora. Gira dopo ogni `npm install` e lo sostituisce con
// `proguard-android-optimize.txt`, come chiede il messaggio di errore. Visto nella prova 9a.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OLD = "getDefaultProguardFile('proguard-android.txt')";
const NEW = "getDefaultProguardFile('proguard-android-optimize.txt')";

export function fixGradle(text) {
  return text.split(OLD).join(NEW);
}

function pluginDirs(root) {
  const out = [];
  for (const name of readdirSync(root)) {
    const dir = path.join(root, name);
    if (name.startsWith(".")) continue;
    if (name.startsWith("@")) out.push(...readdirSync(dir).map((n) => path.join(dir, n)));
    else out.push(dir);
  }
  return out;
}

export function run(root) {
  const fixed = [];
  for (const dir of pluginDirs(root)) {
    const file = path.join(dir, "android", "build.gradle");
    try {
      if (!statSync(file).isFile()) continue;
    } catch {
      continue;
    }
    const text = readFileSync(file, "utf8");
    const next = fixGradle(text);
    if (next !== text) {
      writeFileSync(file, next);
      fixed.push(path.relative(root, dir));
    }
  }
  return fixed;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const fixed = run(path.resolve(import.meta.dirname, "..", "node_modules"));
  console.log(fixed.length ? `proguard sistemato in: ${fixed.join(", ")}` : "proguard: niente da sistemare");
}