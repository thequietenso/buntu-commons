import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { env } from "./common/environment.js";
import { Errors } from "./common/errors.js";
for (const key of ["DATABASE_URL", "JWT_SECRET", "INTERNAL_SERVICE_SECRET"])
  if (
    !process.env[key] ||
    (key !== "DATABASE_URL" && process.env[key]!.length < 32)
  )
    throw new Error("Missing or weak server configuration: " + key);
import type { NestExpressApplication } from "@nestjs/platform-express";
const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  bodyParser: false,
});
app.useBodyParser("json", { limit: 16384 });
app.useGlobalFilters(new Errors());

app.setGlobalPrefix("api/v1");
app.enableCors({
  origin: env.webOrigin,
  allowedHeaders: ["Content-Type", "Authorization"],
});
app.enableShutdownHooks();
await app.listen(env.port, "127.0.0.1");
