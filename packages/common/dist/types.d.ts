import { z } from "zod";
export declare const Side: z.ZodEnum<["BUY", "SELL"]>;
export type Side = z.infer<typeof Side>;
export declare const OrderNew: z.ZodObject<{
    orderId: z.ZodString;
    userId: z.ZodString;
    brokerId: z.ZodString;
    market: z.ZodString;
    side: z.ZodEnum<["BUY", "SELL"]>;
    price: z.ZodNumber;
    quantity: z.ZodNumber;
    orderType: z.ZodDefault<z.ZodEnum<["LIMIT", "IOC", "FOK"]>>;
    timestampMs: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    orderId: string;
    userId: string;
    brokerId: string;
    market: string;
    side: "BUY" | "SELL";
    price: number;
    quantity: number;
    orderType: "LIMIT" | "IOC" | "FOK";
    timestampMs: number;
}, {
    orderId: string;
    userId: string;
    brokerId: string;
    market: string;
    side: "BUY" | "SELL";
    price: number;
    quantity: number;
    timestampMs: number;
    orderType?: "LIMIT" | "IOC" | "FOK" | undefined;
}>;
export type OrderNew = z.infer<typeof OrderNew>;
export declare const OrderCancel: z.ZodObject<{
    orderId: z.ZodString;
    userId: z.ZodString;
    market: z.ZodString;
    timestampMs: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    orderId: string;
    userId: string;
    market: string;
    timestampMs: number;
}, {
    orderId: string;
    userId: string;
    market: string;
    timestampMs: number;
}>;
export type OrderCancel = z.infer<typeof OrderCancel>;
export declare const OrderStatus: z.ZodObject<{
    orderId: z.ZodString;
    market: z.ZodString;
    status: z.ZodEnum<["OPEN", "PARTIAL", "FILLED", "CANCELED", "REJECTED"]>;
    filledQty: z.ZodDefault<z.ZodNumber>;
    remainingQty: z.ZodDefault<z.ZodNumber>;
    reason: z.ZodOptional<z.ZodString>;
    timestampMs: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    status: "OPEN" | "PARTIAL" | "FILLED" | "CANCELED" | "REJECTED";
    orderId: string;
    market: string;
    timestampMs: number;
    filledQty: number;
    remainingQty: number;
    reason?: string | undefined;
}, {
    status: "OPEN" | "PARTIAL" | "FILLED" | "CANCELED" | "REJECTED";
    orderId: string;
    market: string;
    timestampMs: number;
    filledQty?: number | undefined;
    remainingQty?: number | undefined;
    reason?: string | undefined;
}>;
export type OrderStatus = z.infer<typeof OrderStatus>;
export declare const TradeMatched: z.ZodObject<{
    tradeId: z.ZodString;
    market: z.ZodString;
    buyOrderId: z.ZodString;
    sellOrderId: z.ZodString;
    price: z.ZodNumber;
    quantity: z.ZodNumber;
    timestampMs: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    market: string;
    price: number;
    quantity: number;
    timestampMs: number;
    tradeId: string;
    buyOrderId: string;
    sellOrderId: string;
}, {
    market: string;
    price: number;
    quantity: number;
    timestampMs: number;
    tradeId: string;
    buyOrderId: string;
    sellOrderId: string;
}>;
export type TradeMatched = z.infer<typeof TradeMatched>;
export declare const TradeExecuted: z.ZodObject<{
    tradeId: z.ZodString;
    market: z.ZodString;
    buyUserId: z.ZodString;
    sellUserId: z.ZodString;
    price: z.ZodNumber;
    quantity: z.ZodNumber;
    timestampMs: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    market: string;
    price: number;
    quantity: number;
    timestampMs: number;
    tradeId: string;
    buyUserId: string;
    sellUserId: string;
}, {
    market: string;
    price: number;
    quantity: number;
    timestampMs: number;
    tradeId: string;
    buyUserId: string;
    sellUserId: string;
}>;
export type TradeExecuted = z.infer<typeof TradeExecuted>;
export declare const WalletTransfer: z.ZodObject<{
    fromWalletId: z.ZodString;
    toWalletId: z.ZodString;
    currency: z.ZodString;
    amount: z.ZodNumber;
    idempotencyKey: z.ZodString;
}, "strip", z.ZodTypeAny, {
    fromWalletId: string;
    toWalletId: string;
    currency: string;
    amount: number;
    idempotencyKey: string;
}, {
    fromWalletId: string;
    toWalletId: string;
    currency: string;
    amount: number;
    idempotencyKey: string;
}>;
export type WalletTransfer = z.infer<typeof WalletTransfer>;
export declare const WalletLock: z.ZodObject<{
    userId: z.ZodString;
    currency: z.ZodString;
    amount: z.ZodNumber;
    reason: z.ZodOptional<z.ZodString>;
    orderId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    userId: string;
    currency: string;
    amount: number;
    orderId?: string | undefined;
    reason?: string | undefined;
}, {
    userId: string;
    currency: string;
    amount: number;
    orderId?: string | undefined;
    reason?: string | undefined;
}>;
export type WalletLock = z.infer<typeof WalletLock>;
export declare const WalletUnlock: z.ZodObject<{
    userId: z.ZodString;
    currency: z.ZodString;
    amount: z.ZodNumber;
    reason: z.ZodOptional<z.ZodString>;
    orderId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    userId: string;
    currency: string;
    amount: number;
    orderId?: string | undefined;
    reason?: string | undefined;
}, {
    userId: string;
    currency: string;
    amount: number;
    orderId?: string | undefined;
    reason?: string | undefined;
}>;
export type WalletUnlock = z.infer<typeof WalletUnlock>;
export declare const OrderLevel: z.ZodObject<{
    price: z.ZodNumber;
    quantity: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    price: number;
    quantity: number;
}, {
    price: number;
    quantity: number;
}>;
export type OrderLevel = z.infer<typeof OrderLevel>;
export declare const OrderBookUpdate: z.ZodObject<{
    market: z.ZodString;
    bidsUpserts: z.ZodDefault<z.ZodArray<z.ZodObject<{
        price: z.ZodNumber;
        quantity: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        price: number;
        quantity: number;
    }, {
        price: number;
        quantity: number;
    }>, "many">>;
    bidsDeletes: z.ZodDefault<z.ZodArray<z.ZodNumber, "many">>;
    asksUpserts: z.ZodDefault<z.ZodArray<z.ZodObject<{
        price: z.ZodNumber;
        quantity: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        price: number;
        quantity: number;
    }, {
        price: number;
        quantity: number;
    }>, "many">>;
    asksDeletes: z.ZodDefault<z.ZodArray<z.ZodNumber, "many">>;
    sequence: z.ZodNumber;
    snapshotId: z.ZodOptional<z.ZodNumber>;
    timestampMs: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    market: string;
    timestampMs: number;
    bidsUpserts: {
        price: number;
        quantity: number;
    }[];
    bidsDeletes: number[];
    asksUpserts: {
        price: number;
        quantity: number;
    }[];
    asksDeletes: number[];
    sequence: number;
    snapshotId?: number | undefined;
}, {
    market: string;
    timestampMs: number;
    sequence: number;
    bidsUpserts?: {
        price: number;
        quantity: number;
    }[] | undefined;
    bidsDeletes?: number[] | undefined;
    asksUpserts?: {
        price: number;
        quantity: number;
    }[] | undefined;
    asksDeletes?: number[] | undefined;
    snapshotId?: number | undefined;
}>;
export type OrderBookUpdate = z.infer<typeof OrderBookUpdate>;
