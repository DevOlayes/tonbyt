-- Phase 5: use the requested WALTS name while preserving the official registry label.
UPDATE tasks SET
 instructions='Connect using the TON Connect wallet picker. Supported choices include Keeper, Gram Wallet, WALTS (listed in the official wallet registry as Walt), Telegram, and other compatible wallets shown by the live TON Connect registry. After connecting, submit the connected wallet app name and address for TONBYT team review. The one-time reward is credited only after approval.',
 description='Connect a TON wallet through TON Connect. Keeper, Gram Wallet, WALTS (registry name: Walt), Telegram and other compatible registered wallets are supported.',
 updated_at=CURRENT_TIMESTAMP
WHERE task_key='connect_ton_wallet';