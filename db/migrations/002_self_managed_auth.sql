CREATE SCHEMA IF NOT EXISTS musiklist_auth;

CREATE TABLE IF NOT EXISTS musiklist_auth."user" (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL DEFAULT false,
  image text,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  "twoFactorEnabled" boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS musiklist_auth.session (
  id text PRIMARY KEY,
  "expiresAt" timestamptz NOT NULL,
  token text NOT NULL UNIQUE,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  "ipAddress" text,
  "userAgent" text,
  "userId" text NOT NULL REFERENCES musiklist_auth."user"(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS musiklist_auth.account (
  id text PRIMARY KEY,
  "accountId" text NOT NULL,
  "providerId" text NOT NULL,
  "userId" text NOT NULL REFERENCES musiklist_auth."user"(id) ON DELETE CASCADE,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  scope text,
  password text,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now(),
  UNIQUE ("providerId", "accountId")
);

CREATE TABLE IF NOT EXISTS musiklist_auth.verification (
  id text PRIMARY KEY,
  identifier text NOT NULL,
  value text NOT NULL,
  "expiresAt" timestamptz NOT NULL,
  "createdAt" timestamptz DEFAULT now(),
  "updatedAt" timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS musiklist_auth."twoFactor" (
  id text PRIMARY KEY,
  secret text NOT NULL,
  "backupCodes" text NOT NULL,
  "userId" text NOT NULL UNIQUE REFERENCES musiklist_auth."user"(id) ON DELETE CASCADE,
  verified boolean NOT NULL DEFAULT false,
  "failedVerificationCount" integer NOT NULL DEFAULT 0,
  "lockedUntil" timestamptz,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS session_user_id_idx ON musiklist_auth.session ("userId");
CREATE INDEX IF NOT EXISTS account_user_id_idx ON musiklist_auth.account ("userId");
CREATE INDEX IF NOT EXISTS verification_identifier_idx ON musiklist_auth.verification (identifier);
CREATE INDEX IF NOT EXISTS two_factor_user_id_idx ON musiklist_auth."twoFactor" ("userId");

GRANT USAGE ON SCHEMA musiklist_auth TO musiklist_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA musiklist_auth TO musiklist_runtime;
ALTER DEFAULT PRIVILEGES IN SCHEMA musiklist_auth GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO musiklist_runtime;
