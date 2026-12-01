// Fallisce se nel bundle client (.next/static) compaiono segreti.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../.next/static", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const secretNames = ["SUPABASE_SERVICE_ROLE_KEY", "DEEPGRAM_API_KEY", "OPENAI_API_KEY", "STRIPE_SECRET_KEY"];
const secretValues = secretNames.map((n) => process.env[n]).filter((v) => v && v.length > 8);

function* walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

const hits = [];
for (const file of walk(root)) {
  if (!/\.(js|css|map|html)$/.test(file)) continue;
  const text = readFileSync(file, "utf8");
  for (const name of secretNames) if (text.includes(name)) hits.push(`${file}: nome ${name}`);
  for (const v of secretValues) if (text.includes(v)) hits.push(`${file}: valore di un segreto`);
}

if (hits.length) {
  console.error("SEGRETI NEL BUNDLE CLIENT:\n" + hits.join("\n"));
  process.exit(1);
}
console.log("check-bundle: nessun segreto nel bundle client");
