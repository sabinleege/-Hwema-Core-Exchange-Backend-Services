import { InMemoryBus } from "@hwema/common";
export declare class TradeExecutionService {
    private bus;
    constructor(bus: InMemoryBus);
    private onMatched;
}
