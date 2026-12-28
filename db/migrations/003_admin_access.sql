-- MusikList — migration 003
-- Aplicar somente na branch development do Neon.
-- Libera acesso administrativo apenas para IDs explicitamente cadastrados.

BEGIN;

CREATE TABLE public.app_admins (
  user_id TEXT PRIMARY KEY,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.app_admins IS
  'Allowlist de usuários Neon Auth autorizados a administrar o MusikList.';

REVOKE ALL ON TABLE public.app_admins FROM PUBLIC;
GRANT SELECT ON TABLE public.app_admins TO musiklist_test;

COMMIT;
