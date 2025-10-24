import { InMemoryBus } from "@hwema/common";
export declare class MatchingEngineService {
    private bus;
    private books;
    constructor(bus: InMemoryBus);
    private getBook;
    private publishOrderBookUpdate;
    private emitTrade;
    private onNewOrder;
    private onCancel;
}
