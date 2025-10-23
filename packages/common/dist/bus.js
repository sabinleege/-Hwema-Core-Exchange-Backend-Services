"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.InMemoryBus = void 0;
const eventemitter3_1 = __importDefault(require("eventemitter3"));
const logger_1 = require("./logger");
class InMemoryBus {
    constructor() {
        this.emitter = new eventemitter3_1.default();
    }
    publish(message) {
        logger_1.logger.debug({ topic: message.topic, key: message.key }, "bus.publish");
        this.emitter.emit(message.topic, message);
    }
    subscribe(topic, handler) {
        const bound = (msg) => handler(msg);
        this.emitter.on(topic, bound);
        return () => this.emitter.off(topic, bound);
    }
}
exports.InMemoryBus = InMemoryBus;
//# sourceMappingURL=bus.js.map