/** Shared Pino logger: files always, pretty console in non-production. */
import fs from "node:fs";
import path from "node:path";
import pino, { type TransportTargetOptions } from "pino";
import config from "./index";

const logsDir = path.join(process.cwd(), "logs");
fs.mkdirSync(logsDir, { recursive: true }); // File transports fail if this folder is missing

const isProd = config.node_env === "production";

const targets: TransportTargetOptions[] = [
  {
    target: "pino/file",
    level: "error", // error.log is errors only
    options: { destination: path.join(logsDir, "error.log"), mkdir: true },
  },
  {
    target: "pino/file", // combined.log gets every line at or above the logger level
    options: { destination: path.join(logsDir, "combined.log"), mkdir: true },
  },
];

if (!isProd) {
  // human readable terminal output; skip in production(JSON files are enough)
  targets.push({
    target: "pino-pretty",
    options: {
      colorize: true,
      translateTime: "yyyy-mm-dd HH:MM:ss",
      ignore: "pid,hostname",
    },
  });
}

const logger = pino(
  {
    level: isProd ? "info" : "debug", // quieter in prod; extra debug lines while developing
    base: { service: "supertrace" }, // attached to every log so this app is identifiable
    timestamp: pino.stdTimeFunctions.isoTime,
  },
  pino.transport({ targets }),
);

export default logger;
