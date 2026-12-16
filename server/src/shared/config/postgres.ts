import pg, { type Pool, type QueryResult, type QueryResultRow } from "pg";
import config from "./index";
import logger from "./logger";

const { Pool: PgPool } = pg;

class PostgresConnection {
  private pool: Pool | null = null;

  /** Creates the pool on first call, then reuse it. */
  getPool() {
    if (!this.pool) {
      this.pool = new PgPool({
        host: config.postgres.host,
        port: config.postgres.port,
        database: config.postgres.database,
        user: config.postgres.user,
        password: config.postgres.password,
        max: 20,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 2000,
      });

      this.pool.on("error", (err) => {
        logger.error({ err }, "Unexpected error on PostgreSQL connection");
      });

      logger.info("PostgreSQL connection pool created");
    }
    return this.pool;
  }

  /** Runs `SELECT NOW()` to verify Postgres is reachable */
  async testConnection() {
    try {
      const pool = this.getPool();
      const client = await pool.connect();
      const result = await client.query<{ now: Date }>("SELECT NOW()");
      client.release();

      logger.info(`PostgreSQL connected successfully at ${result.rows[0]?.now}`);
    } catch (error) {
      logger.error({ err: error }, "Failed to connect to PostgreSQL");
      throw error;
    }
  }

  /**
   * @param text SQL to run
   * @param params Optional bind values for `$1`, `$2`, …
   */
  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ): Promise<QueryResult<T>> {
    const pool = this.getPool();
    const start = Date.now();
    try {
      const result = await pool.query<T>(text, params);
      const duration = Date.now() - start;
      logger.debug({ text, duration, rows: result.rowCount }, "Executed query");
      return result;
    } catch (error) {
      logger.error({ err: error, text }, "Query error");
      throw error;
    }
  }

  /** Ends the pool. No-op if already closed. Rethrows if `end()` fails. */
  async disconnect() {
    if (!this.pool) return;
    await this.pool.end();
    this.pool = null;
    logger.info("PostgreSQL connection pool disconnected");
  }
}

export default new PostgresConnection();
