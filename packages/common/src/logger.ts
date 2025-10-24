import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  base: undefined,
  redact: {
    paths: ["password", "token", "secret", "accessToken"],
    remove: true,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});
