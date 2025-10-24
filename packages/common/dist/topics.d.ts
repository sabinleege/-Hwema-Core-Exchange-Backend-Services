export declare const Topics: {
    readonly OrdersNew: "orders.new";
    readonly OrdersCancel: "orders.cancel";
    readonly OrdersLog: "orders.log";
    readonly OrdersStatus: "orders.status";
    readonly TradesMatched: "trades.matched";
    readonly TradesExecuted: "trades.executed";
    readonly OrderBookUpdate: "orderbook.update";
    readonly MarketDataTicker: "marketdata.ticker";
    readonly WalletLocked: "wallet.locked";
    readonly WalletUpdated: "wallet.updated";
    readonly ClearingQueue: "clearing.queue";
    readonly NotificationsTrade: "notifications.trade";
};
export type Topic = typeof Topics[keyof typeof Topics];
