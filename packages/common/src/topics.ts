export const Topics = {
  OrdersNew: "orders.new",
  OrdersCancel: "orders.cancel",
  OrdersLog: "orders.log",
  OrdersStatus: "orders.status",
  TradesMatched: "trades.matched",
  TradesExecuted: "trades.executed",
  OrderBookUpdate: "orderbook.update",
  MarketDataTicker: "marketdata.ticker",
  WalletLocked: "wallet.locked",
  WalletUpdated: "wallet.updated",
  ClearingQueue: "clearing.queue",
  NotificationsTrade: "notifications.trade",
} as const;

export type Topic = typeof Topics[keyof typeof Topics];
