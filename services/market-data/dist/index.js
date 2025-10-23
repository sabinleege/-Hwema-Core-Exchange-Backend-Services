"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MarketDataService = void 0;
const express_1 = __importDefault(require("express"));
const common_1 = require("@hwema/common");
const ws_1 = require("ws");
class MarketDataService {
    constructor(bus, port = 0) {
        this.bus = bus;
        this.port = port;
        this.app = (0, express_1.default)();
        this.server = this.app.listen(0);
        this.wss = new ws_1.WebSocketServer({ noServer: true });
        this.boundPort = 0;
        this.latestBook = new Map();
        this.latestTrade = new Map();
        this.app.get("/market/:symbol/ticker", (req, res) => {
            const symbol = req.params.symbol;
            const trade = this.latestTrade.get(symbol);
            res.json({ last: trade?.price ?? null, ts: trade?.timestampMs ?? null });
        });
        this.app.get("/market/:symbol/book", (req, res) => {
            const symbol = req.params.symbol;
            res.json(this.latestBook.get(symbol) ?? {});
        });
        this.bus.subscribe(common_1.Topics.OrderBookUpdate, ({ value }) => {
            const v = value;
            this.latestBook.set(v.market, v);
            this.broadcast({ channel: "orderBook", symbol: v.market, payload: v, ts: Date.now() });
        });
        this.bus.subscribe(common_1.Topics.TradesExecuted, ({ value }) => {
            const v = value;
            this.latestTrade.set(v.market, v);
            this.broadcast({ channel: "trades", symbol: v.market, payload: v, ts: Date.now() });
        });
        this.server.close();
        this.server = this.app.listen(this.port);
        const setBoundPort = () => {
            const addr = this.server.address();
            if (typeof addr === "object" && addr) {
                this.boundPort = addr.port;
            }
        };
        this.server.on("listening", setBoundPort);
        setBoundPort();
        this.server.on("upgrade", (request, socket, head) => {
            if (!request.url)
                return socket.destroy();
            if (!request.url.startsWith("/ws/market/"))
                return socket.destroy();
            this.wss.handleUpgrade(request, socket, head, (ws) => {
                this.wss.emit("connection", ws, request);
            });
        });
        this.wss.on("connection", (ws) => {
            ws.send(JSON.stringify({ channel: "hello", ts: Date.now() }));
        });
    }
    broadcast(message) {
        this.wss.clients.forEach((client) => {
            if (client.readyState === 1) {
                client.send(JSON.stringify(message));
            }
        });
    }
    async close() {
        this.wss.clients.forEach((client) => client.close());
        this.wss.close();
        await new Promise((resolve, reject) => {
            this.server.close((err) => (err ? reject(err) : resolve()));
        });
    }
    getPort() {
        if (this.boundPort)
            return this.boundPort;
        const addr = this.server.address();
        if (typeof addr === "object" && addr)
            return addr.port;
        return this.port;
    }
}
exports.MarketDataService = MarketDataService;
//# sourceMappingURL=index.js.map