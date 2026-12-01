import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { healthRouter } from "./routes/health.js";

const app = express();

app.use(
  cors({
    origin: env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
    credentials: true,
  })
);
app.use(express.json());

app.use(healthRouter);
app.use(env.API_PREFIX, healthRouter);

app.listen(env.PORT, () => {
  console.log(`RoadWatch API listening on port ${env.PORT} (${env.NODE_ENV})`);
});
