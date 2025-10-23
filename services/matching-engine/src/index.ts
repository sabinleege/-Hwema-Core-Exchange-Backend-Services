import TinyQueue from "tinyqueue";
import { InMemoryBus, Topics, OrderNew, OrderCancel, TradeMatched, OrderBookUpdate, OrderLevel, logger } from "@hwema/common";
import { randomUUID } from "crypto";

// Simple price-time priority order structure
interface BookOrder {
  orderId: string;
  userId: string;
  brokerId: string;
  market: string;
  side: "BUY" | "SELL";
  price: number;
  quantity: number;
  remaining: number;
  timestampMs: number;
}

class PriceTimeQueue {
  // For bids, higher price better, earlier time better; for asks, lower price better
  private heap: TinyQueue<BookOrder>;
  constructor(private side: "BUY" | "SELL") {
    this.heap = new TinyQueue<BookOrder>([], (a: BookOrder, b: BookOrder) => {
      if (a.price === b.price) return a.timestampMs - b.timestampMs;
      return this.side === "BUY" ? b.price - a.price : a.price - b.price;
    });
  }
  push(order: BookOrder) { this.heap.push(order); }
  peek(): BookOrder | undefined { return this.heap.peek(); }
  pop(): BookOrder | undefined { return this.heap.pop(); }
  size(): number { return this.heap.length; }
}

export class MatchingEngineService {
  private books: Map<string, { bids: PriceTimeQueue; asks: PriceTimeQueue; sequence: number }>= new Map();

  constructor(private bus: InMemoryBus) {
    this.bus.subscribe(Topics.OrdersNew, ({ value }) => this.onNewOrder(value as any));
    this.bus.subscribe(Topics.OrdersCancel, ({ value }) => this.onCancel(value as any));
  }

  private getBook(market: string) {
    let book = this.books.get(market);
    if (!book) {
      book = { bids: new PriceTimeQueue("BUY"), asks: new PriceTimeQueue("SELL"), sequence: 0 };
      this.books.set(market, book);
    }
    return book;
  }

  private publishOrderBookUpdate(market: string) {
    const book = this.getBook(market);
    const update: OrderBookUpdate = {
      market,
      bidsUpserts: [],
      bidsDeletes: [],
      asksUpserts: [],
      asksDeletes: [],
      sequence: ++book.sequence,
      timestampMs: Date.now(),
    } as any;
    this.bus.publish({ topic: Topics.OrderBookUpdate, key: market, value: update });
  }

  private emitTrade(market: string, buy: BookOrder, sell: BookOrder, price: number, qty: number) {
    const trade: TradeMatched = {
      tradeId: randomUUID(),
      market,
      buyOrderId: buy.orderId,
      sellOrderId: sell.orderId,
      price,
      quantity: qty,
      timestampMs: Date.now(),
    } as any;
    this.bus.publish({ topic: Topics.TradesMatched, key: market, value: trade });
  }

  private onNewOrder(order: any) {
    const parsed = OrderNew.safeParse(order);
    if (!parsed.success) {
      logger.warn({ err: parsed.error.flatten() }, "order.new.invalid");
      return;
    }
    const o = parsed.data;
    const book = this.getBook(o.market);
    const incoming: BookOrder = {
      orderId: o.orderId,
      userId: o.userId,
      brokerId: o.brokerId,
      market: o.market,
      side: o.side,
      price: o.price,
      quantity: o.quantity,
      remaining: o.quantity,
      timestampMs: o.timestampMs,
    };

    if (incoming.side === "BUY") {
      // Try match against best asks
      while (incoming.remaining > 0 && book.asks.size() > 0) {
        const bestAsk = book.asks.peek()!;
        if (incoming.price < bestAsk.price) break; // no cross
        const qty = Math.min(incoming.remaining, bestAsk.remaining);
        bestAsk.remaining -= qty;
        incoming.remaining -= qty;
        this.emitTrade(o.market, incoming, bestAsk, bestAsk.price, qty);
        if (bestAsk.remaining <= 0) book.asks.pop();
      }
      if (incoming.remaining > 0) book.bids.push(incoming);
    } else {
      // SELL: match against best bids
      while (incoming.remaining > 0 && book.bids.size() > 0) {
        const bestBid = book.bids.peek()!;
        if (bestBid.price < incoming.price) break; // no cross
        const qty = Math.min(incoming.remaining, bestBid.remaining);
        bestBid.remaining -= qty;
        incoming.remaining -= qty;
        this.emitTrade(o.market, bestBid, incoming, bestBid.price, qty);
        if (bestBid.remaining <= 0) book.bids.pop();
      }
      if (incoming.remaining > 0) book.asks.push(incoming);
    }

    this.publishOrderBookUpdate(o.market);
  }

  private onCancel(cancel: any) {
    // For simplicity, cancellation not implemented in this minimal MVP
    const parsed = OrderCancel.safeParse(cancel);
    if (!parsed.success) {
      logger.warn({ err: parsed.error.flatten() }, "order.cancel.invalid");
      return;
    }
    // No-op placeholder
    this.publishOrderBookUpdate(parsed.data.market);
  }
}
