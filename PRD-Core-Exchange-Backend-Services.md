## Hwema Core Exchange Backend Services — Product Requirements Document (PRD)

Version: 1.0  
Scope: Matching Engine · Order Book · Trade Execution · Clearing · Market Data · Wallet & Payments  
Audience: System Architects / Backend Engineers / DevOps / Risk & Compliance  
Goal: Deliver an institutional-grade matching and settlement layer for Hwema Exchange capable of scaling to multi-asset, multi-market, multi-broker environments.

---

## 1. Purpose & Objectives

Build a high-throughput, low-latency core exchange backend that:

- Executes and settles orders securely and deterministically.
- Provides millisecond-level market data to traders and brokers.
- Maintains strict financial integrity (no lost, duplicated, or partial trades).
- Complies with regulatory auditability and fault tolerance standards equivalent to major exchanges.

Key invariants:
- Orders are processed in price–time priority within a market partition.
- Trades are committed atomically with balanced ledger entries (double-entry).
- Market data represents a consistent, replayable state derived from authoritative events.
- All actions are idempotent and auditable with end-to-end correlation IDs.

---

## 2. System Overview

| Component | Function | Language / Tech | Latency Target | SLA |
| --- | --- | --- | --- | --- |
| Matching Engine | Price/time order matching | Rust / C++ | < 100 µs avg | 99.999% |
| Order Book Service | Maintain bid/ask depth per market | Go / Rust | < 200 µs | 99.99% |
| Trade Execution Engine | Atomic wallet updates + trade recording | Go / Node.js | < 2 ms | 99.99% |
| Clearing & Settlement | Netting + ledger reconciliation | Node.js / Go | < T + 0.001 s | 99.99% |
| Market Data Service | Real-time ticker & OHLC feeds | Go / Python | < 10 ms broadcast | 99.99% |
| Wallet & Payment Gateway | Asset custody + external transfers | Node.js / Python | — | 99.99% |

- Messaging backbone: Kafka (primary), Redis Streams (local cache fanout)
- DB layer: PostgreSQL (ACID), TimescaleDB (historical time-series), Redis (cache/state)
- Observability: OpenTelemetry, Prometheus, Grafana, ELK
- Secrets/Keys: HashiCorp Vault, HSM-backed keys for custody/signing

---

## 3. Functional Requirements

### 3.1 Matching Engine

Goal: Deterministic matching under price–time priority.

Features:
- Order intake via gRPC stream (from API Gateway) and/or Kafka topic `orders.new`.
- Validation: structure, symbol existence, trading status; reject invalid inputs (fast-fail).
- Priority Queues: two sorted structures per market — bids (desc), asks (asc).
- Matching: when bestBid ≥ bestAsk, generate trades with price=bestAsk.price, quantity=min(bestBid.qty, bestAsk.qty).
- Partial fills: update remaining qty; re-queue residuals.
- Cancel & amend: O(log n) removal + reinsert.
- Persistence: write-ahead event log → Kafka `orders.log`.
- Recovery: load last snapshot per market + replay `orders.log` since snapshot offset.
- Metrics: match rate/ms, queue depth, latencies (histograms), dropped/invalid counts.

Inputs/Outputs:
- In: `orders.new`, `orders.cancel` (Kafka) or gRPC `SubmitOrders` stream.
- Out: `trades.matched` (pre-execution), `orderbook.update`, `orders.status`.

Determinism controls:
- One active partition per market for the matching engine.
- Partitioning key = `market` ensures order among orders for the same market.
- Producer acks=all, idempotent producers enabled; `min.insync.replicas=2`.

### 3.2 Order Book Service

Goal: Canonical book state for APIs and market data.

Responsibilities:
- Consume `orderbook.update` from Matching Engine.
- Serve REST and WebSocket endpoints for depth, ticker, trades.
- Publish incremental deltas every 100 ms; snapshot full book every 1 s to Redis + PostgreSQL.
- Recovery: load latest snapshot + replay deltas up to current offset.

### 3.3 Trade Execution Engine

Goal: Convert matches into irreversible ledger updates.

Functions:
- Consume `trades.matched`.
- Begin DB transaction (SERIALIZABLE or SELECT … FOR UPDATE with explicit locking):
  - Debit seller wallet (asset), credit buyer wallet (asset).
  - Debit buyer wallet (quote), credit seller wallet (quote).
  - Insert trade record.
- Commit; on failure retry idempotently using `trade_id`.
- Emit `trades.executed` event + `notifications.trade`.
- Emit `clearing.queue` for deferred settlement flows.

Atomicity:
- All ledger entries and trade row in one ACID transaction.
- Idempotency key = `trade_id` with unique constraint.

### 3.4 Clearing & Settlement

Goal: Financial finality and net settlement per trading day.

Modes:
- Instant (T+0): crypto pairs, internal wallets.
- Deferred (T+1/T+2): regulated instruments via clearing queue.

Submodules:
- Clearing Queue, Netting Engine, Settlement Processor, Reconciliation Checker, Dispute Resolver.

### 3.5 Market Data Service

Goal: Ultra-low-latency tick data.

Functions:
- Subscribe to `trades.executed` and `orderbook.update`.
- Maintain rolling OHLCV candles (1s → 1d).
- Stream via WebSocket `/ws/market/:symbol`.
- REST endpoints for ticker, trades, candles.
- Persist to TimescaleDB.

Performance: <5 ms end-to-end from `trades.executed` to WS broadcast.

### 3.6 Wallet & Payment Gateway

Goal: Manage balances; connect to external systems.

Internal Wallets:
- Sub-accounts per user×asset; double-entry ledger.
- APIs: balances, transfer, lock, unlock.
- Events: `wallet.locked`, `wallet.updated`, `withdrawal.requested`.

External Integrations:
- Bank APIs (OpenBanking/Swift/ISO 20022), Mobile Money (MTN/Airtel), Blockchain nodes (BTC/ETH/TRON RPC).

Reconciliation: hourly internal vs external; alert > threshold.

---

## 4. APIs and Contracts

### 4.1 gRPC (order ingress and control)

Proto package: `hwema.exchange.v1`

```proto
syntax = "proto3";
package hwema.exchange.v1;

message OrderNew {
  string order_id = 1;        // client-supplied idempotency key
  string user_id = 2;
  string broker_id = 3;
  string market = 4;          // e.g., "BTC/USDT"
  enum Side { SIDE_UNSPECIFIED = 0; BUY = 1; SELL = 2; }
  Side side = 5;
  double price = 6;           // limit price
  double quantity = 7;        // desired size
  string order_type = 8;      // LIMIT, IOC, FOK (extensible)
  int64 timestamp_ms = 9;
}

message OrderCancel {
  string order_id = 1;
  string user_id = 2;
  string market = 3;
  int64 timestamp_ms = 4;
}

message OrderStatus {
  string order_id = 1;
  string market = 2;
  string status = 3;          // OPEN, PARTIAL, FILLED, CANCELED, REJECTED
  double filled_qty = 4;
  double remaining_qty = 5;
  string reason = 6;          // on rejection/cancel
  int64 timestamp_ms = 7;
}

message TradeMatched {
  string trade_id = 1;
  string market = 2;
  string buy_order_id = 3;
  string sell_order_id = 4;
  double price = 5;
  double quantity = 6;
  int64 timestamp_ms = 7;
}

message TradeExecuted {
  string trade_id = 1;
  string market = 2;
  string buy_user_id = 3;
  string sell_user_id = 4;
  double price = 5;
  double quantity = 6;
  int64 timestamp_ms = 7;
}

service OrderGateway {
  rpc SubmitOrders(stream OrderNew) returns (stream OrderStatus);
  rpc CancelOrders(stream OrderCancel) returns (stream OrderStatus);
}
```

Guidelines:
- Use mTLS; enforce per-broker rate limits; propagate `x-request-id` and `traceparent`.
- Backpressure: server-side flow control; client retries with exponential backoff and jitter.

### 4.2 REST (market data and wallets)

- GET `/market/:symbol/book?depth=50`
  - 200: `{ symbol, bids: [[price, qty]...], asks: [[price, qty]...], ts }`
- GET `/market/:symbol/ticker`
  - 200: `{ last, open, high, low, volume_24h, ts }`
- GET `/market/:symbol/trades?limit=200`
  - 200: `[{ price, qty, side, ts }...]`
- GET `/candles?symbol=BTC/USDT&interval=1m&limit=1000`
  - 200: `[{ t, o, h, l, c, v }]`

Wallets:
- GET `/wallets/:user_id`
- POST `/wallets/transfer` → `{ from_wallet_id, to_wallet_id, currency, amount, idempotency_key }`
- POST `/wallets/lock` → `{ user_id, currency, amount, reason, order_id }`
- POST `/wallets/unlock` → `{ user_id, currency, amount, reason, order_id }`

### 4.3 WebSocket (market data)

- Endpoint: `/ws/market/:symbol`
- Subscriptions: `ticker`, `orderBook`, `trades`, `candles` (client can select channels)
- Message frame:
```json
{
  "channel":"ticker|orderBook|trades|candles",
  "symbol":"BTC/USDT",
  "payload": { /* channel-specific */ },
  "ts": 1697901000123
}
```

---

## 5. Kafka Topics, Partitioning, and Schemas

Schema format: Protobuf (via Schema Registry with Protobuf support). Keys are strings; values are Protobuf messages defined above. All producers use idempotence (`enable.idempotence=true`) and acks=all. Consumers are transactional where applicable (EOS2 pattern) for write-side services.

| Topic | Key | Value | Partitions | RF | Cleanup | Compaction |
| --- | --- | --- | --- | --- | --- | --- |
| `orders.new` | `market` | `OrderNew` | N_markets | 3 | delete | — |
| `orders.cancel` | `market` | `OrderCancel` | N_markets | 3 | delete | — |
| `orders.log` | `market` | `OrderNew`/`OrderCancel` | N_markets | 3 | delete | — |
| `orders.status` | `order_id` | `OrderStatus` | 8–32 | 3 | compact | compact |
| `trades.matched` | `market` | `TradeMatched` | N_markets | 3 | delete | — |
| `trades.executed` | `trade_id` | `TradeExecuted` | 32–64 | 3 | delete | — |
| `orderbook.update` | `market` | `OrderBookUpdate` | N_markets | 3 | delete | — |
| `marketdata.ticker` | `symbol` | `Ticker` | 16 | 3 | delete | — |
| `wallet.locked` | `user_id` | `WalletLocked` | 16 | 3 | compact | compact |
| `wallet.updated` | `user_id` | `WalletUpdated` | 32 | 3 | compact | compact |
| `clearing.queue` | `settlement_batch_id|market` | `TradeExecuted` | 16 | 3 | delete | — |
| `notifications.trade` | `user_id` | `TradeExecuted` | 32 | 3 | delete | — |

Partitioning:
- Matching Engine runs with one consumer instance per market partition to guarantee in-partition order.
- Order status is keyed by `order_id` for efficient compaction and status lookup.

Retention and ordering:
- `orders.log` retains 7 days for replay; `orders.status` compacted with delete.retention.ms=7d.
- Exactly-once semantics in Trade Execution: consume `trades.matched`, write DB transaction, produce `trades.executed` within a single transactional producer session to prevent duplicates.

Ordering and idempotency:
- All ingress orders for a market must be produced to the same partition. If multiple producers exist, a shared `StickyPartitioner` seeded on `market` is enforced.
- Idempotency keys: `order_id` (ingress), `trade_id` (match/execute), enforced via DB UNIQUE and compacted topics.

OrderBookUpdate schema (delta-based):
```proto
message OrderLevel { double price = 1; double quantity = 2; }
message OrderBookUpdate {
  string market = 1;
  repeated OrderLevel bids_upserts = 2;
  repeated double bids_deletes = 3; // price levels to remove
  repeated OrderLevel asks_upserts = 4;
  repeated double asks_deletes = 5;
  int64 sequence = 6;               // per-market monotonic seq
  int64 snapshot_id = 7;            // full snapshot id reference
  int64 timestamp_ms = 8;
}
```

---

## 6. Data Model and SQL DDL

PostgreSQL 15+, TimescaleDB for time-series tables. Enable `pgcrypto` for UUIDs and `timescaledb`.

```sql
-- Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS timescaledb;

-- Enumerations
DO $$ BEGIN
  CREATE TYPE order_status AS ENUM ('OPEN','PARTIAL','FILLED','CANCELED','REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE ledger_type AS ENUM ('DEBIT','CREDIT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE ledger_status AS ENUM ('PENDING','SETTLED','REVERSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Orders
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_order_id TEXT NOT NULL,            -- idempotency key
  user_id UUID NOT NULL,
  broker_id UUID NOT NULL,
  market TEXT NOT NULL,                     -- e.g., 'BTC/USDT'
  side TEXT NOT NULL CHECK (side IN ('BUY','SELL')),
  order_type TEXT NOT NULL CHECK (order_type IN ('LIMIT','IOC','FOK')),
  price NUMERIC(28,10) NOT NULL CHECK (price > 0),
  quantity NUMERIC(28,10) NOT NULL CHECK (quantity > 0),
  remaining NUMERIC(28,10) NOT NULL CHECK (remaining >= 0),
  status order_status NOT NULL DEFAULT 'OPEN',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_orders_client_order_id
  ON orders (client_order_id, market);

CREATE INDEX IF NOT EXISTS ix_orders_market_status_created
  ON orders (market, status, created_at DESC);

CREATE INDEX IF NOT EXISTS ix_orders_open_partial
  ON orders (market, price)
  WHERE status IN ('OPEN','PARTIAL');

-- Trades (hypertable)
CREATE TABLE IF NOT EXISTS trades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trade_id TEXT NOT NULL UNIQUE,            -- idempotency key from engine
  buy_order_id UUID NOT NULL REFERENCES orders(id),
  sell_order_id UUID NOT NULL REFERENCES orders(id),
  market TEXT NOT NULL,
  price NUMERIC(28,10) NOT NULL CHECK (price > 0),
  quantity NUMERIC(28,10) NOT NULL CHECK (quantity > 0),
  executed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

SELECT create_hypertable('trades','executed_at', if_not_exists => TRUE);
CREATE INDEX IF NOT EXISTS ix_trades_market_time ON trades (market, executed_at DESC);

-- Wallets
CREATE TABLE IF NOT EXISTS wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  currency TEXT NOT NULL,
  available NUMERIC(28,10) NOT NULL CHECK (available >= 0),
  locked NUMERIC(28,10) NOT NULL CHECK (locked >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, currency)
);

-- Ledger Entries
CREATE TABLE IF NOT EXISTS ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trade_id UUID REFERENCES trades(id),
  user_id UUID NOT NULL,
  currency TEXT NOT NULL,
  amount NUMERIC(28,10) NOT NULL,           -- signed semantic governed by type
  type ledger_type NOT NULL,
  status ledger_status NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_ledger_user_currency ON ledger_entries (user_id, currency);
CREATE INDEX IF NOT EXISTS ix_ledger_trade ON ledger_entries (trade_id);

-- Settlements
CREATE TABLE IF NOT EXISTS settlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id TEXT NOT NULL,
  broker_id UUID NOT NULL,
  net_amount NUMERIC(28,10) NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING','PROCESSING','SETTLED','FAILED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_settlements_broker_status ON settlements (broker_id, status);

-- Market Snapshots
CREATE TABLE IF NOT EXISTS market_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  symbol TEXT NOT NULL,
  book JSONB NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_market_snapshots_symbol_time ON market_snapshots (symbol, timestamp DESC);
```

Transaction guidance (Trade Execution):
- Use `BEGIN; SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;` or `READ COMMITTED` with `SELECT ... FOR UPDATE` on affected wallet rows; retry on serialization failure.
- Invariants: sum of credits equals sum of debits per trade; no negative balances after commit.

---

## 7. Non-Functional Requirements and SLO/SLIs

### 7.1 Latency and Throughput Targets

- Matching Engine: <100 µs avg, <250 µs p99 per order decision.
- Order Book update propagation: <200 µs to publish delta (intra-DC).
- Trade Execution: <2 ms p95 from `trades.matched` to DB commit.
- Market Data broadcast: <10 ms p95 from `trades.executed` to WS delivery.
- API RTT: <10 ms p95 (intra-region).
- Throughput: ≥ 1,000,000 orders/minute (≈16,667 orders/sec sustained) with headroom ×2.

### 7.2 SLIs (per service)

- Ingress success rate: successful orders / total orders.
- Matching latency: histogram; p50/p95/p99.
- Kafka lag: consumer lag per partition; alert if > 3 s.
- Trade commit time: DB transaction duration; histogram.
- WebSocket delivery: end-to-end event-to-client latency.
- Data freshness: max age of last `orderbook.update` per symbol.

### 7.3 SLOs

- Availability: 99.99% for APIs, 99.999% for Matching Engine path.
- Latency: targets above at p95; error budget policy of 0.01% monthly for core path.

### 7.4 Capacity Planning

Assumptions:
- 1M orders/min peak; 15% cancellations; 20% partial fills.
- Average payload size (Kafka value) ~ 200–400 bytes (Protobuf).

Kafka:
- Partitions: one per active market for `orders.*` and `orderbook.update` (scale with markets); 32–64 for `trades.executed`.
- RF=3, `min.insync.replicas=2`, acks=all.

DB:
- Primary + 2 replicas (streaming). WAL archiving to object storage.
- Trades hypertable chunk size: 1 day; compression after 3 days.

Compute:
- Matching Engine: CPU-pinned pods; 1 core per hot market; NUMA awareness.
- Market Data: WS nodes horizontally scaled; HPA on connections + event rate.

---

## 8. Observability, Security, Compliance

### 8.1 Observability

- Tracing: OpenTelemetry across gRPC and Kafka (propagate `traceparent` in headers/record headers).
- Metrics (Prometheus):
  - `orders_ingested_total{market}`
  - `matching_latency_seconds{le,market}` (histogram)
  - `kafka_consumer_lag{topic,partition}`
  - `trade_commit_duration_seconds` (histogram)
  - `ws_clients_connected{symbol}`
  - `wallet_balance_mismatch_total`
- Logging: JSON; include `trace_id`, `order_id`, `trade_id`, `market`; PII minimized/anonymized; route to ELK.

### 8.2 Security

- Network: mTLS (TLS 1.3) between services; RBAC via SPIFFE/SPIRE identities.
- AuthZ: OPA/rego policies for admin and broker actions.
- Secrets: Vault with short-lived dynamic DB creds; envelope encryption; rotate keys.
- Data at rest: Transparent disk encryption; DB column-level encryption for sensitive fields.
- Key custody: HSM-backed keys for blockchain signers.
- Hardening: minimal base images, non-root, seccomp, AppArmor, read-only FS, pod security standards.

### 8.3 Compliance Mapping

- MiFID II: clock sync (≤100 µs within DC), full audit trail of order lifecycle; retention ≥7 years.
- ISO 27001: access control, logging, incident response, asset management covered via policies and tooling herein.
- FATF: transaction monitoring hooks; suspicious activity events to Compliance pipeline.
- GDPR: data minimization; right-to-erasure processes; PII classification & masking.

---

## 9. Testing, Simulation, and Benchmarking

- Unit tests: ≥90% coverage per microservice; property-based tests for matching determinism.
- Integration tests: end-to-end with ephemeral Kafka/Postgres; golden-record replays.
- Simulation harness: historical order flow replay at ×1–×10 speed; correctness assertions on trades and balances.
- Chaos testing: pod/node kills, broker failures; verify no lost trades and bounded recovery time.
- Performance: target 1M orders/min sustained; publish latency and throughput curves; soak tests 24–72h.
- Fault injection: artificial Kafka lag, DB failover, schema evolution (backward/forward compatibility) rehearsals.

---

## 10. Operational Runbooks

- High Kafka lag:
  - Check consumer health, rebalance events, partition hotspots.
  - Scale consumers; check broker I/O; throttle producers if needed.
- Matching latency spike:
  - Inspect GC/heap (if GC language), CPU throttling, noisy neighbors; relocate pods.
- DB replication lag > 3 s:
  - Investigate WAL shipping, I/O saturation; failover if primary degraded.
- Order book divergence (API vs engine):
  - Trigger resnapshot; compare sequence numbers; rebuild in-memory book from snapshot + deltas.
- Negative wallet balance detected (guard trip):
  - Auto-freeze affected account; run reconciliation; escalate to on-call.
- Schema evolution:
  - Use Schema Registry compatibility rules; rollout producers before consumers when adding optional fields.

Runbook metadata: all playbooks stored in `/runbooks/*` with step-by-step commands and dashboards links.

---

## 11. Disaster Recovery (DR)

- Topology: multi-region clusters: `core-exchange`, `data-services`, `wallets` per region.
- Kafka: MirrorMaker 2 cross-region; async replication with lag SLAs; DR topic ACLs.
- Postgres: physical streaming replication to remote region; periodic base backups to object storage; `patroni` or managed HA.
- Redis: active–passive with disk persistence (AOF) and replication.
- RTO/RPO: RTO ≤ 15 min, RPO ≤ 30 s for trading data; custody keys geographically redundant.
- DR Drills: quarterly failover exercises; document recovery times and gaps.

---

## 12. Deployment Architecture

- Kubernetes: namespaces per environment and region; PDBs, HPAs, VPA for right-sizing.
- Affinity/Anti-affinity: spread replicas across zones; pin matching engine pods to isolated nodes with CPU pinning.
- CI/CD: GitHub Actions → image build & scan → Argo CD progressive delivery (canary) with auto-rollbacks.
- Config: Helm charts per service; encrypted values via SOPS + Vault.

---

## 13. Acceptance Criteria

- Deterministic order matching under load with verifiable price–time priority.
- No trade loss across node failures (validated via chaos tests and audit logs).
- Market data latency <10 ms p95 from `trades.executed` to client.
- Ledger balances exactly equal wallet balances and clearing balances at all times.
- Recovery from snapshot ≤10 s; full replay within SLA.
- Backward/forward-compatible schema migrations with zero-downtime rollout.

---

## 14. Appendices

### 14.1 Example Order Book Snapshot
```json
{
  "symbol":"BTC/USDT",
  "bids":[[55000.1,1.5],[54999.5,0.8]],
  "asks":[[55001.0,1.2],[55002.2,0.6]],
  "timestamp":1697901000123
}
```

### 14.2 Sequence and Replay
- Matching Engine emits monotonically increasing `sequence` per market on `orderbook.update`.
- Consumers detect gaps and request resnapshot via admin API or wait for periodic snapshot.
- Snapshots stored with `snapshot_id`, Kafka offsets, and checksum for verification.

### 14.3 Risk Engine Hooks
- Pre-trade checks: balance, exposure, credit/margin; reject with reason codes.
- Post-trade: update exposure; trigger alerts when breaching thresholds.

### 14.4 Metrics Naming Conventions
- `{service}_{metric}_{unit}` with labels `{market,broker_id,partition}` as applicable.

---

End of document.
