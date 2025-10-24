import express from "express";
import { InMemoryBus, Topics, OrderBookUpdate, TradeExecuted } from "@hwema/common";
import { WebSocketServer } from "ws";
import type { Server as HttpServer } from "http";

export class MarketDataService {
  private app = express();
  private server: HttpServer = this.app.listen(0);
  private wss = new WebSocketServer({ noServer: true });
  private boundPort: number = 0;

  private latestBook: Map<string, OrderBookUpdate> = new Map();
  private latestTrade: Map<string, TradeExecuted> = new Map();

  constructor(private bus: InMemoryBus, private port = 0) {
    this.app.get("/market/:symbol/ticker", (req, res) => {
      const symbol = req.params.symbol;
      const trade = this.latestTrade.get(symbol);
      res.json({ last: trade?.price ?? null, ts: trade?.timestampMs ?? null });
    });
    this.app.get("/market/:symbol/book", (req, res) => {
      const symbol = req.params.symbol;
      res.json(this.latestBook.get(symbol) ?? {});
    });

    this.bus.subscribe(Topics.OrderBookUpdate, ({ value }) => {
      const v = value as any as OrderBookUpdate;
      this.latestBook.set(v.market, v);
      this.broadcast({ channel: "orderBook", symbol: v.market, payload: v, ts: Date.now() });
    });
    this.bus.subscribe(Topics.TradesExecuted, ({ value }) => {
      const v = value as any as TradeExecuted;
      this.latestTrade.set(v.market, v);
      this.broadcast({ channel: "trades", symbol: v.market, payload: v, ts: Date.now() });
    });

    this.server.close();
    this.server = this.app.listen(this.port);
    const setBoundPort = () => {
      const addr = this.server.address();
      if (typeof addr === "object" && addr) {
        this.boundPort = (addr as any).port;
      }
    };
    this.server.on("listening", setBoundPort);
    setBoundPort();

    this.server.on("upgrade", (request, socket, head) => {
      if (!request.url) return socket.destroy();
      if (!request.url.startsWith("/ws/market/")) return socket.destroy();
      this.wss.handleUpgrade(request, socket, head, (ws) => {
        this.wss.emit("connection", ws, request);
      });
    });

    this.wss.on("connection", (ws) => {
      ws.send(JSON.stringify({ channel: "hello", ts: Date.now() }));
    });
  }

  private broadcast(message: any) {
    this.wss.clients.forEach((client) => {
      if ((client as any).readyState === 1) {
        (client as any).send(JSON.stringify(message));
      }
    });
  }

  async close(): Promise<void> {
    this.wss.clients.forEach((client) => (client as any).close());
    this.wss.close();
    await new Promise<void>((resolve, reject) => {
      this.server.close((err?: Error) => (err ? reject(err) : resolve()));
    });
  }

  getPort(): number {
    if (this.boundPort) return this.boundPort;
    const addr = this.server.address();
    if (typeof addr === "object" && addr) return (addr as any).port as number;
    return this.port;
  }
}
