import express from "express";
import { InMemoryBus, Topics, OrderNew, OrderCancel } from "@hwema/common";
import type { Server as HttpServer } from "http";

export class OrderGatewayService {
  private app = express();
  private server: HttpServer = this.app.listen(0);

  constructor(private bus: InMemoryBus, private port = 0) {
    this.app.use(express.json());

    this.app.post("/orders", (req, res) => {
      const parsed = OrderNew.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
      this.bus.publish({ topic: Topics.OrdersNew, key: parsed.data.market, value: parsed.data });
      return res.status(202).json({ accepted: true });
    });

    this.app.post("/orders/cancel", (req, res) => {
      const parsed = OrderCancel.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
      this.bus.publish({ topic: Topics.OrdersCancel, key: parsed.data.market, value: parsed.data });
      return res.status(202).json({ accepted: true });
    });

    this.server.close();
    this.server = this.app.listen(this.port);
  }

  async close(): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      this.server.close((err?: Error) => (err ? reject(err) : resolve()));
    });
  }

  getPort(): number {
    const addr = this.server.address();
    if (typeof addr === "object" && addr) return (addr as any).port as number;
    return this.port;
  }
}
