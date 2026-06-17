import { z } from "zod";
import { createApp } from "./app.js";
import { db, initializeDatabase } from "./db.js";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000)
});

const env = envSchema.parse(process.env);

initializeDatabase(db);

const app = createApp(db);

app.listen(env.PORT, () => {
  console.log(`Server listening on http://localhost:${env.PORT}`);
});
