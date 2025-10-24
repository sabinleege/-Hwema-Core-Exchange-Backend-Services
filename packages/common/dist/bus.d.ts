export type BusMessage<T> = {
    topic: string;
    key?: string;
    value: T;
};
export declare class InMemoryBus {
    private emitter;
    publish<T>(message: BusMessage<T>): void;
    subscribe<T>(topic: string, handler: (message: BusMessage<T>) => void): () => void;
}
