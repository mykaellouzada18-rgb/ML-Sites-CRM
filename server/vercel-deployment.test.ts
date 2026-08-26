import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = resolve(import.meta.dirname, "..");

describe("contrato de deploy do Vercel", () => {
  it("publica somente o bundle Vite e preserva a função dinâmica do CRM", async () => {
    const config = JSON.parse(await readFile(resolve(projectRoot, "vercel.json"), "utf8"));
    expect(config.framework).toBe("vite");
    expect(config.buildCommand).toBe("pnpm build");
    expect(config.outputDirectory).toBe("dist/public");
    expect(config.functions).toHaveProperty("api/index.ts");
    expect(config.functions).toHaveProperty("api/[...path].ts");
    expect(config.rewrites).toEqual(expect.arrayContaining([expect.objectContaining({ destination: "/index.html" })]));
  });

  it("separa a função serverless da inicialização de porta usada somente no desenvolvimento local", async () => {
    const [appSource, localEntrySource, functionSource] = await Promise.all([
      readFile(resolve(projectRoot, "server/app.ts"), "utf8"),
      readFile(resolve(projectRoot, "server/_core/index.ts"), "utf8"),
      readFile(resolve(projectRoot, "api/index.ts"), "utf8"),
    ]);
    expect(appSource).toContain("export function createApp");
    expect(appSource).not.toContain("server.listen");
    expect(localEntrySource).toContain("server.listen");
    expect(functionSource).toContain("export default app");
  });
});
