BEGIN;

-- Let the authenticated role perform writes through the API; the existing RLS policy continues to restrict rows to admins.
GRANT INSERT, UPDATE, DELETE ON TABLE public.projects TO authenticated;

COMMIT;

