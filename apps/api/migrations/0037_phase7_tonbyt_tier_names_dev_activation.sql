-- Phase 7 naming and development-test availability. Do not mark legal review complete.
UPDATE mystery_box_tiers SET display_name=CASE tier_key WHEN 'basic' THEN 'Spark' WHEN 'plus' THEN 'Pulse' WHEN 'premium' THEN 'Orbit' WHEN 'elite' THEN 'Nova' END,enabled=1,updated_at=CURRENT_TIMESTAMP;
