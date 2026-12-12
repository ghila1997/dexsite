// Trappola dal design della 9b: nella build per gli store non devono restare i permessi e gli indirizzi delle prove.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const manifest = readFileSync(new URL("../android/app/src/main/AndroidManifest.xml", import.meta.url), "utf8");

test("niente rete locale ne' traffico in chiaro su Android", () => {
  assert.doesNotMatch(manifest, /ACCESS_LOCAL_NETWORK/);
  assert.doesNotMatch(manifest, /networkSecurityConfig/);
  assert.match(manifest, /usesCleartextTraffic="false"/);
});

test("permessi del microfono in sottofondo presenti", () => {
  for (const p of ["RECORD_AUDIO", "FOREGROUND_SERVICE_MICROPHONE", "WAKE_LOCK", "POST_NOTIFICATIONS"]) {
    assert.match(manifest, new RegExp(`android.permission.${p}"`), p);
  }
  assert.match(manifest, /foregroundServiceType="microphone"/);
});

test("l'app apre app.dexsite.it, salvo CAP_URL per le prove", async () => {
  delete process.env.CAP_URL;
  const { default: config } = await import(`../capacitor.config.ts?${Date.now()}`);
  assert.equal(config.appId, "it.dexsite.app");
  assert.equal(config.appName, "Dexsite");
  assert.equal(config.server.url, "https://app.dexsite.it/app");
  assert.equal(config.server.errorPath, "offline.html");
  assert.equal(config.server.cleartext, undefined);
});