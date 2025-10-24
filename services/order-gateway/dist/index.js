"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderGatewayService = void 0;
const express_1 = __importDefault(require("express"));
const common_1 = require("@hwema/common");
class OrderGatewayService {
    constructor(bus, port = 0) {
        this.bus = bus;
        this.port = port;
        this.app = (0, express_1.default)();
        this.server = this.app.listen(0);
        this.app.use(express_1.default.json());
        this.app.post("/orders", (req, res) => {
            const parsed = common_1.OrderNew.safeParse(req.body);
            if (!parsed.success)
                return res.status(400).json({ error: parsed.error.flatten() });
            this.bus.publish({ topic: common_1.Topics.OrdersNew, key: parsed.data.market, value: parsed.data });
            return res.status(202).json({ accepted: true });
        });
        this.app.post("/orders/cancel", (req, res) => {
            const parsed = common_1.OrderCancel.safeParse(req.body);
            if (!parsed.success)
                return res.status(400).json({ error: parsed.error.flatten() });
            this.bus.publish({ topic: common_1.Topics.OrdersCancel, key: parsed.data.market, value: parsed.data });
            return res.status(202).json({ accepted: true });
        });
        this.server.close();
        this.server = this.app.listen(this.port);
    }
    async close() {
        await new Promise((resolve, reject) => {
            this.server.close((err) => (err ? reject(err) : resolve()));
        });
    }
    getPort() {
        const addr = this.server.address();
        if (typeof addr === "object" && addr)
            return addr.port;
        return this.port;
    }
}
exports.OrderGatewayService = OrderGatewayService;
//# sourceMappingURL=index.js.map