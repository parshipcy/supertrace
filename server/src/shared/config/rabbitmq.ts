import amqp, { type Channel, type ChannelModel } from "amqplib";
import config from "./index";
import logger from "./logger";

class RabbitMQConnection {
  private connection: ChannelModel | null = null; // amqplib v2: connect() returns ChannelModel
  private channel: Channel | null = null;
  private connectPromise: Promise<Channel> | null = null; // in-flight connect shared by concurrent callers

  /** Reuses an open channel; overlapping calls wait on the same connect. */
  async connect() {
    if (this.channel) {
      return this.channel;
    }

    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.connectPromise = this.open();
    try {
      return await this.connectPromise;
    } finally {
      this.connectPromise = null; // next connect() may reconnect after close/error
    }
  }

  private async open() {
    try {
      logger.info({ queue: config.rabbitmq.queue }, "Connecting to RabbitMQ");

      this.connection = await amqp.connect(config.rabbitmq.url);
      this.channel = config.rabbitmq.publisherConfirm
        ? await this.connection.createConfirmChannel()
        : await this.connection.createChannel();

      const dlqName = `${config.rabbitmq.queue}.dlq`;

      await this.channel.assertQueue(dlqName, {
        durable: true, // survive broker restart
      });

      // Failed/nacked messages from the main queue are routed to the DLQ
      await this.channel.assertQueue(config.rabbitmq.queue, {
        durable: true,
        arguments: {
          "x-dead-letter-exchange": "", // default exchange
          "x-dead-letter-routing-key": dlqName,
        },
      });

      logger.info({ queue: config.rabbitmq.queue }, "RabbitMQ connected");

      this.connection.on("close", () => {
        logger.warn("RabbitMQ connection closed");
        this.connection = null;
        this.channel = null;
      });

      this.connection.on("error", (err) => {
        logger.error({ err }, "RabbitMQ connection error");
        this.connection = null;
        this.channel = null;
      });

      return this.channel;
    } catch (error) {
      this.connection = null;
      this.channel = null;
      logger.error({ err: error }, "Failed to connect to RabbitMQ");
      throw error;
    }
  }

  getChannel() {
    return this.channel;
  }

  getStatus() {
    if (!this.connection || !this.channel) return "disconnected";
    return "connected";
  }

  /** Close channel first, then the connection. Rethrows if either close fails. */
  async close() {
    try {
      if (this.channel) {
        await this.channel.close();
        this.channel = null;
      }
      if (this.connection) {
        await this.connection.close();
        this.connection = null;
      }

      logger.info("RabbitMQ connection closed");
    } catch (error) {
      logger.error({ err: error }, "Error closing RabbitMQ connection");
      throw error;
    }
  }
}

export default new RabbitMQConnection();
