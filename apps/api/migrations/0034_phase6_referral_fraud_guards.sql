-- Phase 6 hardening: enforce self-referral rejection at the database boundary as well as in the service.
CREATE TRIGGER IF NOT EXISTS trg_referral_reject_self_telegram
BEFORE INSERT ON referral_attributions
WHEN (SELECT telegram_id FROM users WHERE id=NEW.referrer_user_id)=NEW.referred_telegram_id
BEGIN
 SELECT RAISE(IGNORE);
END;

CREATE TRIGGER IF NOT EXISTS trg_referral_reject_self_user
BEFORE INSERT ON referral_attributions
WHEN NEW.referred_user_id IS NOT NULL AND NEW.referrer_user_id=NEW.referred_user_id
BEGIN
 SELECT RAISE(IGNORE);
END;

CREATE TRIGGER IF NOT EXISTS trg_referral_immutable_owner
BEFORE UPDATE OF referrer_user_id,referred_telegram_id ON referral_attributions
WHEN NEW.referrer_user_id<>OLD.referrer_user_id OR NEW.referred_telegram_id<>OLD.referred_telegram_id
BEGIN
 SELECT RAISE(ABORT,'referral_attribution_owner_is_immutable');
END;
