-- Keep wallet-connection rewards unavailable until a verifiable TON wallet integration is shipped.
UPDATE tasks SET enabled=0,updated_at=CURRENT_TIMESTAMP
WHERE task_key='connect_ton_wallet';
