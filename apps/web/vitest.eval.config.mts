import path from "node:path";
import { defineConfig } from "vitest/config";

/** Solo per `npm run eval:ai`: prove con l'AI vera, fuori da `npm test` e dalla CI. */
export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: { environment: "node", include: ["src/**/*.eval.ts"], testTimeout: 120_000 },
});
