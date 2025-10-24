import { InMemoryBus } from "@hwema/common";
export declare class MarketDataService {
    private bus;
    private port;
    private app;
    private server;
    private wss;
    private boundPort;
    private latestBook;
    private latestTrade;
    constructor(bus: InMemoryBus, port?: number);
    private broadcast;
    close(): Promise<void>;
    getPort(): number;
}
