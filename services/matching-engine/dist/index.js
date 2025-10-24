"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MatchingEngineService = void 0;
const tinyqueue_1 = __importDefault(require("tinyqueue"));
const common_1 = require("@hwema/common");
const crypto_1 = require("crypto");
class PriceTimeQueue {
    constructor(side) {
        this.side = side;
        this.heap = new tinyqueue_1.default([], (a, b) => {
            if (a.price === b.price)
                return a.timestampMs - b.timestampMs;
            return this.side === "BUY" ? b.price - a.price : a.price - b.price;
        });
    }
    push(order) { this.heap.push(order); }
    peek() { return this.heap.peek(); }
    pop() { return this.heap.pop(); }
    size() { return this.heap.length; }
}
class MatchingEngineService {
    constructor(bus) {
        this.bus = bus;
        this.books = new Map();
        this.bus.subscribe(common_1.Topics.OrdersNew, ({ value }) => this.onNewOrder(value));
        this.bus.subscribe(common_1.Topics.OrdersCancel, ({ value }) => this.onCancel(value));
    }
    getBook(market) {
        let book = this.books.get(market);
        if (!book) {
            book = { bids: new PriceTimeQueue("BUY"), asks: new PriceTimeQueue("SELL"), sequence: 0 };
            this.books.set(market, book);
        }
        return book;
    }
    publishOrderBookUpdate(market) {
        const book = this.getBook(market);
        const update = {
            market,
            bidsUpserts: [],
            bidsDeletes: [],
            asksUpserts: [],
            asksDeletes: [],
            sequence: ++book.sequence,
            timestampMs: Date.now(),
        };
        this.bus.publish({ topic: common_1.Topics.OrderBookUpdate, key: market, value: update });
    }
    emitTrade(market, buy, sell, price, qty) {
        const trade = {
            tradeId: (0, crypto_1.randomUUID)(),
            market,
            buyOrderId: buy.orderId,
            sellOrderId: sell.orderId,
            price,
            quantity: qty,
            timestampMs: Date.now(),
        };
        this.bus.publish({ topic: common_1.Topics.TradesMatched, key: market, value: trade });
    }
    onNewOrder(order) {
        const parsed = common_1.OrderNew.safeParse(order);
        if (!parsed.success) {
            common_1.logger.warn({ err: parsed.error.flatten() }, "order.new.invalid");
            return;
        }
        const o = parsed.data;
        const book = this.getBook(o.market);
        const incoming = {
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
                const bestAsk = book.asks.peek();
                if (incoming.price < bestAsk.price)
                    break; // no cross
                const qty = Math.min(incoming.remaining, bestAsk.remaining);
                bestAsk.remaining -= qty;
                incoming.remaining -= qty;
                this.emitTrade(o.market, incoming, bestAsk, bestAsk.price, qty);
                if (bestAsk.remaining <= 0)
                    book.asks.pop();
            }
            if (incoming.remaining > 0)
                book.bids.push(incoming);
        }
        else {
            // SELL: match against best bids
            while (incoming.remaining > 0 && book.bids.size() > 0) {
                const bestBid = book.bids.peek();
                if (bestBid.price < incoming.price)
                    break; // no cross
                const qty = Math.min(incoming.remaining, bestBid.remaining);
                bestBid.remaining -= qty;
                incoming.remaining -= qty;
                this.emitTrade(o.market, bestBid, incoming, bestBid.price, qty);
                if (bestBid.remaining <= 0)
                    book.bids.pop();
            }
            if (incoming.remaining > 0)
                book.asks.push(incoming);
        }
        this.publishOrderBookUpdate(o.market);
    }
    onCancel(cancel) {
        // For simplicity, cancellation not implemented in this minimal MVP
        const parsed = common_1.OrderCancel.safeParse(cancel);
        if (!parsed.success) {
            common_1.logger.warn({ err: parsed.error.flatten() }, "order.cancel.invalid");
            return;
        }
        // No-op placeholder
        this.publishOrderBookUpdate(parsed.data.market);
    }
}
exports.MatchingEngineService = MatchingEngineService;
//# sourceMappingURL=index.js.map