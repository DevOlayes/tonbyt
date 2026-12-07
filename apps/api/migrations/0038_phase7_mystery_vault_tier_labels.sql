-- Use complete TONBYT Mystery Vault tier labels in user-facing catalogue.
UPDATE mystery_box_tiers SET display_name=CASE tier_key WHEN 'basic' THEN 'Spark Vault' WHEN 'plus' THEN 'Pulse Vault' WHEN 'premium' THEN 'Orbit Vault' WHEN 'elite' THEN 'Nova Vault' END,updated_at=CURRENT_TIMESTAMP;
