import EventEmitter from "eventemitter3";
import { logger } from "./logger";

export type BusMessage<T> = {
  topic: string;
  key?: string;
  value: T;
};

export class InMemoryBus {
  private emitter = new EventEmitter();

  publish<T>(message: BusMessage<T>): void {
    logger.debug({ topic: message.topic, key: message.key }, "bus.publish");
    this.emitter.emit(message.topic, message);
  }

  subscribe<T>(topic: string, handler: (message: BusMessage<T>) => void): () => void {
    const bound = (msg: BusMessage<T>) => handler(msg);
    this.emitter.on(topic, bound);
    return () => this.emitter.off(topic, bound);
  }
}
