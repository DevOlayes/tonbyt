-- Phase 5: enable the TON Connect wallet task.
-- Wallet connection is completed in the Mini App through TonConnect. The submission remains
-- under manual review because a client-side connection event alone is not a server-verifiable
-- proof of wallet ownership and must never trigger an automatic reward.
UPDATE tasks SET enabled=1,verification_method='manual',
 description='Connect a TON wallet to TONBYT using TonConnect, then submit the connected wallet details for review.',
 instructions='Use the TonConnect wallet picker to connect a TON wallet. Keeper, Gram Wallet, WALTS and other compatible TON Connect wallets can appear in the picker when they publish a supported TonConnect connection. After connecting, submit the displayed wallet address and wallet-app name. The TONBYT team reviews the submission before crediting the one-time reward.',
 updated_at=CURRENT_TIMESTAMP
WHERE task_key='connect_ton_wallet';