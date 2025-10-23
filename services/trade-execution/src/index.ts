import { InMemoryBus, Topics, TradeMatched, TradeExecuted, logger } from "@hwema/common";

export class TradeExecutionService {
  constructor(private bus: InMemoryBus) {
    this.bus.subscribe(Topics.TradesMatched, ({ value }) => this.onMatched(value as any));
  }

  private onMatched(trade: any) {
    const t = trade as TradeMatched;
    // In a real implementation, we'd perform DB atomic updates
    const executed: TradeExecuted = {
      tradeId: t.tradeId,
      market: t.market,
      buyUserId: t.buyOrderId, // placeholder; would map to users via order
      sellUserId: t.sellOrderId,
      price: t.price,
      quantity: t.quantity,
      timestampMs: Date.now(),
    } as any;

    logger.info({ tradeId: executed.tradeId, market: executed.market, qty: executed.quantity }, "trade.executed");
    this.bus.publish({ topic: Topics.TradesExecuted, key: executed.tradeId, value: executed });
  }
}
