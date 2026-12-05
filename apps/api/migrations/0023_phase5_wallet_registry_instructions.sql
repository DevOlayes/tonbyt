-- Phase 5: align wallet task instructions with the current official TON Connect wallet registry.
UPDATE tasks SET
 instructions='Use the TonConnect wallet picker to connect a TON wallet. The current official registry includes Keeper, Gram Wallet, Walt (formerly Wallet in Telegram), Telegram Wallet, and other compatible wallets; additional registered wallets appear automatically. After connecting, submit the displayed wallet address and wallet-app name. The TONBYT team reviews the submission before crediting the one-time reward.',
 updated_at=CURRENT_TIMESTAMP
WHERE task_key='connect_ton_wallet';