-- better-auth 1.7 checks the schema at startup and refuses every auth request
-- until these exist. A twoFactor row stays unverified until its first code is
-- checked, and too many wrong codes lock it for a while.
--
-- Additive and nullable: the deploy still on better-auth 1.5 ignores them.
-- Existing rows default to verified, so enrolled staff keep their second factor.

ALTER TABLE "twoFactor" ADD COLUMN IF NOT EXISTS verified BOOLEAN DEFAULT TRUE;
ALTER TABLE "twoFactor" ADD COLUMN IF NOT EXISTS "failedVerificationCount" INTEGER DEFAULT 0;
ALTER TABLE "twoFactor" ADD COLUMN IF NOT EXISTS "lockedUntil" TIMESTAMPTZ;
