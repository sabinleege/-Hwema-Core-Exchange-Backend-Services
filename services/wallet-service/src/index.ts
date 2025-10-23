import { InMemoryBus, Topics, TradeExecuted, WalletLock, WalletUnlock, logger } from "@hwema/common";

interface Balance { available: number; locked: number; }

export class WalletService {
  private balances = new Map<string, Balance>(); // key: userId|currency

  constructor(private bus: InMemoryBus) {
    this.bus.subscribe(Topics.TradesExecuted, ({ value }) => this.onTradeExecuted(value as any));
  }

  private key(userId: string, currency: string) { return `${userId}|${currency}`; }
  private getBalance(userId: string, currency: string): Balance {
    const k = this.key(userId, currency);
    let b = this.balances.get(k);
    if (!b) { b = { available: 1_000_000, locked: 0 }; this.balances.set(k, b); }
    return b;
  }

  lock(input: WalletLock) {
    const bal = this.getBalance(input.userId, input.currency);
    if (bal.available < input.amount) throw new Error("insufficient funds");
    bal.available -= input.amount;
    bal.locked += input.amount;
    this.bus.publish({ topic: Topics.WalletLocked, key: input.userId, value: input });
  }

  unlock(input: WalletUnlock) {
    const bal = this.getBalance(input.userId, input.currency);
    if (bal.locked < input.amount) throw new Error("insufficient locked funds");
    bal.locked -= input.amount;
    bal.available += input.amount;
    this.bus.publish({ topic: Topics.WalletUpdated, key: input.userId, value: { userId: input.userId, currency: input.currency, available: bal.available, locked: bal.locked } });
  }

  private onTradeExecuted(trade: any) {
    const t = trade as TradeExecuted;
    // Simplified: market like BTC/USDT, buyer receives asset, pays quote
    const [assetRaw, quoteRaw] = t.market.split("/");
    const asset = assetRaw ?? "ASSET";
    const quote = quoteRaw ?? "QUOTE";
    // credit buyer asset
    const buyerAsset = this.getBalance(t.buyUserId, asset);
    buyerAsset.available += t.quantity;
    // debit buyer quote
    const buyerQuote = this.getBalance(t.buyUserId, quote);
    buyerQuote.available -= t.price * t.quantity;
    // debit seller asset
    const sellerAsset = this.getBalance(t.sellUserId, asset);
    sellerAsset.available -= t.quantity;
    // credit seller quote
    const sellerQuote = this.getBalance(t.sellUserId, quote);
    sellerQuote.available += t.price * t.quantity;

    logger.info({ tradeId: t.tradeId, market: t.market }, "wallets.updated");

    this.bus.publish({ topic: Topics.WalletUpdated, key: t.buyUserId, value: { userId: t.buyUserId, asset, quote } });
    this.bus.publish({ topic: Topics.WalletUpdated, key: t.sellUserId, value: { userId: t.sellUserId, asset, quote } });
  }
}
