# ADR-001: API Monitoring System Architecture (part 1)

- **Status:** Accepted
- **Decision:** Use an asynchronous, event-driven architecture to ingest, process, and analyze API activity for multiple tenants.

## Context

In part 1 the platform monitors APIs belonging to multiple clients. Each tenant is identified and authenticated using its own API key and credentials. The system captures request data, including latency, request volume, success rates, and error rates, while keeping tenant data isolated.

## Decision

Use an Express-based API gateway and ingest service to accept API-hit events and publish them to RabbitMQ. A background consumer reads messages from the queue and passes them to a processor engine. Store raw events in MongoDB and processed, aggregated metrics in PostgreSQL.

The architecture is:

```mermaid
flowchart LR
    Client(("Client")) --> Gateway["API Gateway<br/>Express"]

    Gateway --> Ingest

    EventSource["Event Source / Trigger"] --> Exchange

    subgraph VPC["VPC BACKEND NETWORK"]
        direction TB
        Ingest["Express API Server<br/>(Ingest)"]
        Consumer["Background Consumer<br/>consumer.js"]
        Processor["Processor Engine"]

        Consumer --> Processor
    end

    Ingest -->|"Publish API-hit events"| Exchange

    subgraph RABBIT["RABBITMQ PROCESSOR"]
        direction TB
        Exchange["RabbitMQ Exchange"]
        Queue["RabbitMQ Queue<br/>api_hits"]
        DLQ["Dead Letter Queue<br/>DLQ (Error Path Only)"]

        Exchange --> Queue
        Queue -->|"Error Path Only"| DLQ
    end

    Queue -->|"Consume messages"| Consumer

    subgraph DATABASE["DATABASE LAYER"]
        direction TB
        Mongo[("MongoDB Raw Events<br/>(Source of Truth)")]
        PostgreSQL[("PostgreSQL Metrics DB<br/>(Aggregates)")]
    end

    Processor -->|"Raw Data"| Mongo
    Processor -->|"Processed Data"| PostgreSQL

    Admin["Admin Tools<br/>pgAdmin + MongoDB Compass<br/>+ RabbitMQ UI"]

    Admin -.->|"RabbitMQ management"| DLQ
    Admin -.->|"MongoDB Compass"| Mongo
    Admin -.->|"pgAdmin"| PostgreSQL

    classDef gateway fill:#26364d,stroke:#60a5fa,color:#fff
    classDef backend fill:#263d2f,stroke:#4ade80,color:#fff
    classDef rabbit fill:#49351e,stroke:#fbbf24,color:#fff
    classDef database fill:#30264c,stroke:#a78bfa,color:#fff
    classDef admin fill:#353535,stroke:#aaa,color:#fff
    classDef event fill:#55302d,stroke:#fb7185,color:#fff

    class Gateway gateway
    class Ingest,Consumer,Processor backend
    class Exchange,Queue,DLQ rabbit
    class Mongo,PostgreSQL database
    class Admin admin
    class EventSource event
```

## Processing and Resilience

- RabbitMQ decouples ingestion from processing, allowing the API to accept events without waiting for database operations.
- The consumer retries failed message processing. Messages that continue to fail are routed to the Dead Letter Queue (DLQ) for inspection and recovery.
- A circuit breaker protects downstream processing when a dependency is unhealthy. It moves through **Closed**, **Open**, and **Half-Open** states, temporarily blocking requests and then allowing limited test traffic during recovery.
- If ingestion or processing is unavailable, events should be buffered for later delivery where possible; the buffering and retention policy must be defined during implementation.

## Data Storage

- **MongoDB:** Stores raw, semi-structured API events and acts as the source of truth for captured event data.
- **PostgreSQL:** Stores processed metrics and aggregates used for analytical queries, dashboards, and time-based reporting.

## Operations and Deployment

Use MongoDB Compass, pgAdmin, and the RabbitMQ Management UI for database and queue inspection. Run the services and dependencies in a Docker Compose environment so the complete stack can be started consistently with a single command.

## Consequences

This design separates event ingestion from processing, supports tenant-oriented monitoring, and provides a durable path for handling processing failures. It also introduces operational complexity: RabbitMQ, two database systems, retries, circuit-breaker configuration, and tenant isolation must all be monitored and maintained.
