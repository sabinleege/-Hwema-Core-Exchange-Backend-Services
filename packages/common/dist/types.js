"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderBookUpdate = exports.OrderLevel = exports.WalletUnlock = exports.WalletLock = exports.WalletTransfer = exports.TradeExecuted = exports.TradeMatched = exports.OrderStatus = exports.OrderCancel = exports.OrderNew = exports.Side = void 0;
const zod_1 = require("zod");
exports.Side = zod_1.z.enum(["BUY", "SELL"]);
exports.OrderNew = zod_1.z.object({
    orderId: zod_1.z.string(),
    userId: zod_1.z.string(),
    brokerId: zod_1.z.string(),
    market: zod_1.z.string(),
    side: exports.Side,
    price: zod_1.z.number().positive(),
    quantity: zod_1.z.number().positive(),
    orderType: zod_1.z.enum(["LIMIT", "IOC", "FOK"]).default("LIMIT"),
    timestampMs: zod_1.z.number().int(),
});
exports.OrderCancel = zod_1.z.object({
    orderId: zod_1.z.string(),
    userId: zod_1.z.string(),
    market: zod_1.z.string(),
    timestampMs: zod_1.z.number().int(),
});
exports.OrderStatus = zod_1.z.object({
    orderId: zod_1.z.string(),
    market: zod_1.z.string(),
    status: zod_1.z.enum(["OPEN", "PARTIAL", "FILLED", "CANCELED", "REJECTED"]),
    filledQty: zod_1.z.number().nonnegative().default(0),
    remainingQty: zod_1.z.number().nonnegative().default(0),
    reason: zod_1.z.string().optional(),
    timestampMs: zod_1.z.number().int(),
});
exports.TradeMatched = zod_1.z.object({
    tradeId: zod_1.z.string(),
    market: zod_1.z.string(),
    buyOrderId: zod_1.z.string(),
    sellOrderId: zod_1.z.string(),
    price: zod_1.z.number().positive(),
    quantity: zod_1.z.number().positive(),
    timestampMs: zod_1.z.number().int(),
});
exports.TradeExecuted = zod_1.z.object({
    tradeId: zod_1.z.string(),
    market: zod_1.z.string(),
    buyUserId: zod_1.z.string(),
    sellUserId: zod_1.z.string(),
    price: zod_1.z.number().positive(),
    quantity: zod_1.z.number().positive(),
    timestampMs: zod_1.z.number().int(),
});
exports.WalletTransfer = zod_1.z.object({
    fromWalletId: zod_1.z.string(),
    toWalletId: zod_1.z.string(),
    currency: zod_1.z.string(),
    amount: zod_1.z.number().positive(),
    idempotencyKey: zod_1.z.string(),
});
exports.WalletLock = zod_1.z.object({
    userId: zod_1.z.string(),
    currency: zod_1.z.string(),
    amount: zod_1.z.number().positive(),
    reason: zod_1.z.string().optional(),
    orderId: zod_1.z.string().optional(),
});
exports.WalletUnlock = zod_1.z.object({
    userId: zod_1.z.string(),
    currency: zod_1.z.string(),
    amount: zod_1.z.number().positive(),
    reason: zod_1.z.string().optional(),
    orderId: zod_1.z.string().optional(),
});
exports.OrderLevel = zod_1.z.object({ price: zod_1.z.number(), quantity: zod_1.z.number() });
exports.OrderBookUpdate = zod_1.z.object({
    market: zod_1.z.string(),
    bidsUpserts: zod_1.z.array(exports.OrderLevel).default([]),
    bidsDeletes: zod_1.z.array(zod_1.z.number()).default([]),
    asksUpserts: zod_1.z.array(exports.OrderLevel).default([]),
    asksDeletes: zod_1.z.array(zod_1.z.number()).default([]),
    sequence: zod_1.z.number().int(),
    snapshotId: zod_1.z.number().int().optional(),
    timestampMs: zod_1.z.number().int(),
});
//# sourceMappingURL=types.js.map