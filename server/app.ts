import "dotenv/config";
import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./_core/oauth";
import { registerStorageProxy } from "./_core/storageProxy";
import { appRouter } from "./routers";
import { createContext } from "./_core/context";
import { handleFollowUpSchedule } from "./scheduled/followUps";

/**
 * Cria somente as rotas dinâmicas do CRM. A inicialização de porta e a entrega
 * do bundle Vite permanecem na entrada local para que esta mesma aplicação
 * possa ser exportada como Vercel Function sem abrir um servidor persistente.
 */
export function createApp() {
  const app = express();
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  app.post("/api/scheduled/follow-ups", handleFollowUpSchedule);
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  return app;
}
