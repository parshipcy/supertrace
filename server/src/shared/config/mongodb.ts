import mongoose, { type Connection } from "mongoose";
import config from "./index";
import logger from "./logger";

class ConnectMongoDB {
  private connection: Connection | null = null;

  /**
   * This method is used to connect to the MongoDB database.
   * @returns {Promise<Connection | null>} The MongoDB connection.
   * @throws {Error} If the connection fails.
   */
  async connect() {
    try {
      if (this.connection) {
        logger.info("MongoDB already connected");
        return this.connection;
      }

      await mongoose.connect(config.mongo.uri, {
        dbName: config.mongo.dbName,
      });

      this.connection = mongoose.connection;

      this.connection.on("error", (error: Error) => {
        logger.error({ err: error }, "MongoDB connection error");
      });

      this.connection.on("disconnected", () => {
        logger.info("MongoDB disconnected");
      });

      logger.info(`Connected to MongoDB successfully: ${config.mongo.dbName}`);
      return this.connection;
    } catch (error) {
      logger.error({ err: error }, "Failed to connect to MongoDB");
      throw error;
    }
  }

  /**
   * This method is used to disconnect from the MongoDB database.
   */
  async disconnect() {
    try {
      if (this.connection) {
        await this.connection.close();
        this.connection = null;
        logger.info("MongoDB disconnected");
      }
    } catch (error) {
      logger.error({ err: error }, "Failed to disconnect from MongoDB");
      throw error;
    }
  }

  /**
   * This method is used to get the MongoDB connection.
   * @returns {Connection | null} The MongoDB connection.
   */
  getConnection() {
    return this.connection;
  }
}

export default new ConnectMongoDB();
