import { InMemoryBus } from "@hwema/common";
export declare class OrderGatewayService {
    private bus;
    private port;
    private app;
    private server;
    constructor(bus: InMemoryBus, port?: number);
    close(): Promise<void>;
    getPort(): number;
}
