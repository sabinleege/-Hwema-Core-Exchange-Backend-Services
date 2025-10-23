import { InMemoryBus, WalletLock, WalletUnlock } from "@hwema/common";
export declare class WalletService {
    private bus;
    private balances;
    constructor(bus: InMemoryBus);
    private key;
    private getBalance;
    lock(input: WalletLock): void;
    unlock(input: WalletUnlock): void;
    private onTradeExecuted;
}
