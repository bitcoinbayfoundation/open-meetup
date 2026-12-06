-- A claim keeps the award its bounty posted when it was filed. The destination
-- is checked against these terms when it's pasted, and the reviewer pays by
-- them, so a later edit to the bounty doesn't change what an open claim is owed.

ALTER TABLE bounty_claims ADD COLUMN IF NOT EXISTS bounty_award_sats INTEGER;
ALTER TABLE bounty_claims ADD COLUMN IF NOT EXISTS bounty_award_is_max BOOLEAN;

UPDATE bounty_claims c
   SET bounty_award_sats = b.award_sats, bounty_award_is_max = b.award_is_max
  FROM bounties b
 WHERE b.id = c.bounty_id AND c.bounty_award_sats IS NULL;

ALTER TABLE bounty_claims ALTER COLUMN bounty_award_sats SET NOT NULL;
ALTER TABLE bounty_claims ALTER COLUMN bounty_award_is_max SET NOT NULL;
