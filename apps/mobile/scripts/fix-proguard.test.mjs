import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fixGradle, run } from "./fix-proguard.mjs";

test("sostituisce solo la regola vecchia", () => {
  const before = "proguardFiles getDefaultProguardFile('proguard-android.txt'), 'proguard-rules.pro'";
  assert.equal(fixGradle(before), "proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'");
  const ok = "proguardFiles getDefaultProguardFile('proguard-android-optimize.txt')";
  assert.equal(fixGradle(ok), ok);
});

test("trova i plugin, anche quelli con @, e non tocca gli altri", () => {
  const root = mkdtempSync(path.join(tmpdir(), "nm-"));
  const put = (rel, text) => {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), text);
  };
  put("@x/rec/android/build.gradle", "getDefaultProguardFile('proguard-android.txt')");
  put("plain/android/build.gradle", "getDefaultProguardFile('proguard-android-optimize.txt')");
  put("noandroid/index.js", "");
  assert.deepEqual(run(root), [path.join("@x", "rec")]);
  assert.match(readFileSync(path.join(root, "@x/rec/android/build.gradle"), "utf8"), /optimize/);
  assert.deepEqual(run(root), []);
});