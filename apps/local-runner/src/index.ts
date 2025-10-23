import { InMemoryBus, logger } from "@hwema/common";
import { MatchingEngineService } from "@hwema/matching-engine";
import { TradeExecutionService } from "@hwema/trade-execution";
import { MarketDataService } from "@hwema/market-data";
import { OrderGatewayService } from "@hwema/order-gateway";
import { WalletService } from "@hwema/wallet-service";
import axios from "axios";
import process from "process";

async function main() {
  const bus = new InMemoryBus();

  // Wire services
  const matching = new MatchingEngineService(bus);
  const exec = new TradeExecutionService(bus);
  const wallets = new WalletService(bus);
  const market = new MarketDataService(bus, process.env.MARKET_PORT ? Number(process.env.MARKET_PORT) : 0);
  const gateway = new OrderGatewayService(bus, process.env.GATEWAY_PORT ? Number(process.env.GATEWAY_PORT) : 0);

  logger.info("Local runner started");

  // Demo flow: submit two orders that match
  const now = Date.now();
  const baseUrl = `http://localhost:${(gateway as any).getPort()}`;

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

  await axios.post(`${baseUrl}/orders`, order1);
  await axios.post(`${baseUrl}/orders`, order2);

  logger.info("Submitted demo orders. Visit ticker at /market/BTC/USDT/ticker on market-data.");

  // Keep process alive briefly to allow messages flow in tests/environments
  await new Promise((r) => setTimeout(r, 1000));
  await market.close();
  await gateway.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
