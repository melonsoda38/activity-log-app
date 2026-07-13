import { z } from "zod";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { db, initializeDatabase } from "./db.js";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(58234)
});

const env = envSchema.parse(process.env);

initializeDatabase(db);

const app = createApp(db, {
  clientDistDir: getClientDistDir()
});

app.listen(env.PORT, () => {
  console.log(`Server listening on http://localhost:${env.PORT}`);
});

function getClientDistDir() {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const clientDistDir = path.resolve(currentDir, "../../client/dist");

  if (!fs.existsSync(path.join(clientDistDir, "index.html"))) {
    return undefined;
  }

  return clientDistDir;
}
