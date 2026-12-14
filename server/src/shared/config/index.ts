/** Central app settings: reads process.env (via .env) with local dev fallbacks. */
import dotenv from "dotenv";
dotenv.config(); // Must run before any process.env access below

const config = {
  node_env: process.env.NODE_ENV || "development",
  port: parseInt(process.env.PORT || "5000", 10),

  mongo: {
    uri: process.env.MONGO_URI || "mongodb://localhost:27017/supertrace",
    dbName: process.env.MONGO_DB_NAME || "supertrace",
  },

  postgres: {
    host: process.env.POSTGRES_HOST || "localhost",
    port: parseInt(process.env.POSTGRES_PORT || "5432", 10),
    user: process.env.POSTGRES_USER || "supertrace",
    password: process.env.POSTGRES_PASSWORD || "supertrace12",
    database: process.env.POSTGRES_DB || "supertracedb",
  },

  rabbitmq: {
    url: process.env.RABBITMQ_URL || "amqp://supertrace:supertrace12@localhost:5672/supertrace-vhost",
    queue: process.env.RABBITMQ_QUEUE || "supertrace_queue",
    // Env vars are strings; only the literal "true" enables publisher confirms
    publisherConfirm: process.env.RABBITMQ_PUBLISHER_CONFIRM === "true",
    retryAttempts: parseInt(process.env.RABBITMQ_RETRY_ATTEMPTS || "3", 10),
    retryDelay: parseInt(process.env.RABBITMQ_RETRY_DELAY || "1000", 10), // ms between retries
  },

  jwt: {
    // Override JWT_SECRET in production — default is for local dev only
    secret: process.env.JWT_SECRET || "supertrace_secret",
    expiresIn: process.env.JWT_EXPIRES_IN || "24h",
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || "900000", 10), // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_MAX || "1000", 10), // requests per window per client
  },
} as const; // Narrow types for Config export and safer imports

export type Config = typeof config;
export default config;