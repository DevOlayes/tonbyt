-- Restore the four canonical Master Blueprint Gift Box tiers and keep them visible in Tasks.
-- Opening remains protected by the existing legal-review gate in mystery-boxes.ts.
UPDATE mystery_box_tiers
SET display_name=CASE tier_key
  WHEN 'basic' THEN 'Basic'
  WHEN 'plus' THEN 'Plus'
  WHEN 'premium' THEN 'Premium'
  WHEN 'elite' THEN 'Elite'
END,
enabled=1,
updated_at=CURRENT_TIMESTAMP
WHERE tier_key IN ('basic','plus','premium','elite');
