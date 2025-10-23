"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@hwema/common");
const matching_engine_1 = require("@hwema/matching-engine");
const trade_execution_1 = require("@hwema/trade-execution");
const market_data_1 = require("@hwema/market-data");
const order_gateway_1 = require("@hwema/order-gateway");
const wallet_service_1 = require("@hwema/wallet-service");
const axios_1 = __importDefault(require("axios"));
const process_1 = __importDefault(require("process"));
async function main() {
    const bus = new common_1.InMemoryBus();
    // Wire services
    const matching = new matching_engine_1.MatchingEngineService(bus);
    const exec = new trade_execution_1.TradeExecutionService(bus);
    const wallets = new wallet_service_1.WalletService(bus);
    const market = new market_data_1.MarketDataService(bus, process_1.default.env.MARKET_PORT ? Number(process_1.default.env.MARKET_PORT) : 0);
    const gateway = new order_gateway_1.OrderGatewayService(bus, process_1.default.env.GATEWAY_PORT ? Number(process_1.default.env.GATEWAY_PORT) : 0);
    common_1.logger.info("Local runner started");
    // Demo flow: submit two orders that match
    const now = Date.now();
    const baseUrl = `http://localhost:${gateway.getPort()}`;
    await new Promise((r) => setTimeout(r, 300));
    const order1 = {
        orderId: "o1",
        userId: "buyer1",
        brokerId: "b1",
        market: "BTC/USDT",
        side: "BUY",
        price: 55000,
        quantity: 0.5,
        orderType: "LIMIT",
        timestampMs: now,
    };
    const order2 = {
        orderId: "o2",
        userId: "seller1",
        brokerId: "b2",
        market: "BTC/USDT",
        side: "SELL",
        price: 54999.5,
        quantity: 0.3,
        orderType: "LIMIT",
        timestampMs: now + 1,
    };
    await axios_1.default.post(`${baseUrl}/orders`, order1);
    await axios_1.default.post(`${baseUrl}/orders`, order2);
    common_1.logger.info("Submitted demo orders. Visit ticker at /market/BTC/USDT/ticker on market-data.");
    // Keep process alive briefly to allow messages flow in tests/environments
    await new Promise((r) => setTimeout(r, 1000));
    await market.close();
    await gateway.close();
}
main().catch((err) => {
    console.error(err);
    process_1.default.exit(1);
});
//# sourceMappingURL=index.js.map