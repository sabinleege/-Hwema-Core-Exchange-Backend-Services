import { z } from "zod";

export const Side = z.enum(["BUY", "SELL"]);
export type Side = z.infer<typeof Side>;

export const OrderNew = z.object({
  orderId: z.string(),
  userId: z.string(),
  brokerId: z.string(),
  market: z.string(),
  side: Side,
  price: z.number().positive(),
  quantity: z.number().positive(),
  orderType: z.enum(["LIMIT", "IOC", "FOK"]).default("LIMIT"),
  timestampMs: z.number().int(),
});
export type OrderNew = z.infer<typeof OrderNew>;

export const OrderCancel = z.object({
  orderId: z.string(),
  userId: z.string(),
  market: z.string(),
  timestampMs: z.number().int(),
});
export type OrderCancel = z.infer<typeof OrderCancel>;

export const OrderStatus = z.object({
  orderId: z.string(),
  market: z.string(),
  status: z.enum(["OPEN", "PARTIAL", "FILLED", "CANCELED", "REJECTED"]),
  filledQty: z.number().nonnegative().default(0),
  remainingQty: z.number().nonnegative().default(0),
  reason: z.string().optional(),
  timestampMs: z.number().int(),
});
export type OrderStatus = z.infer<typeof OrderStatus>;

export const TradeMatched = z.object({
  tradeId: z.string(),
  market: z.string(),
  buyOrderId: z.string(),
  sellOrderId: z.string(),
  price: z.number().positive(),
  quantity: z.number().positive(),
  timestampMs: z.number().int(),
});
export type TradeMatched = z.infer<typeof TradeMatched>;

export const TradeExecuted = z.object({
  tradeId: z.string(),
  market: z.string(),
  buyUserId: z.string(),
  sellUserId: z.string(),
  price: z.number().positive(),
  quantity: z.number().positive(),
  timestampMs: z.number().int(),
});
export type TradeExecuted = z.infer<typeof TradeExecuted>;

export const WalletTransfer = z.object({
  fromWalletId: z.string(),
  toWalletId: z.string(),
  currency: z.string(),
  amount: z.number().positive(),
  idempotencyKey: z.string(),
});
export type WalletTransfer = z.infer<typeof WalletTransfer>;

export const WalletLock = z.object({
  userId: z.string(),
  currency: z.string(),
  amount: z.number().positive(),
  reason: z.string().optional(),
  orderId: z.string().optional(),
});
export type WalletLock = z.infer<typeof WalletLock>;

export const WalletUnlock = z.object({
  userId: z.string(),
  currency: z.string(),
  amount: z.number().positive(),
  reason: z.string().optional(),
  orderId: z.string().optional(),
});
export type WalletUnlock = z.infer<typeof WalletUnlock>;

export const OrderLevel = z.object({ price: z.number(), quantity: z.number() });
export type OrderLevel = z.infer<typeof OrderLevel>;

export const OrderBookUpdate = z.object({
  market: z.string(),
  bidsUpserts: z.array(OrderLevel).default([]),
  bidsDeletes: z.array(z.number()).default([]),
  asksUpserts: z.array(OrderLevel).default([]),
  asksDeletes: z.array(z.number()).default([]),
  sequence: z.number().int(),
  snapshotId: z.number().int().optional(),
  timestampMs: z.number().int(),
});
export type OrderBookUpdate = z.infer<typeof OrderBookUpdate>;
