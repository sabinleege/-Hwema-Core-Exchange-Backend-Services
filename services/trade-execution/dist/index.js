"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TradeExecutionService = void 0;
const common_1 = require("@hwema/common");
class TradeExecutionService {
    constructor(bus) {
        this.bus = bus;
        this.bus.subscribe(common_1.Topics.TradesMatched, ({ value }) => this.onMatched(value));
    }
    onMatched(trade) {
        const t = trade;
        // In a real implementation, we'd perform DB atomic updates
        const executed = {
            tradeId: t.tradeId,
            market: t.market,
            buyUserId: t.buyOrderId, // placeholder; would map to users via order
            sellUserId: t.sellOrderId,
            price: t.price,
            quantity: t.quantity,
            timestampMs: Date.now(),
        };
        common_1.logger.info({ tradeId: executed.tradeId, market: executed.market, qty: executed.quantity }, "trade.executed");
        this.bus.publish({ topic: common_1.Topics.TradesExecuted, key: executed.tradeId, value: executed });
    }
}
exports.TradeExecutionService = TradeExecutionService;
//# sourceMappingURL=index.js.map