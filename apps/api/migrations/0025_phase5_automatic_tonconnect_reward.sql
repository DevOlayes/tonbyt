-- Phase 5: a successful TON Connect session completes the wallet task automatically.
-- The Mini App reports the connected session to the authenticated API, which credits once.
UPDATE tasks SET
 verification_method='automatic',
 description='Connect a TON wallet to TONBYT using the TON Connect wallet picker.',
 instructions='Connect Keeper, Gram Wallet, WALTS (listed as Walt), Telegram Wallet, or another compatible wallet shown by TON Connect. A successful connection automatically completes this task and credits its one-time reward. No manual submission or admin review is required.',
 updated_at=CURRENT_TIMESTAMP
WHERE task_key='connect_ton_wallet';
