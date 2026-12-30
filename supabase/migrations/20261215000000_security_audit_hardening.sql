-- ============================================================================
-- Security Audit Hardening Migration
-- Remediates findings #4, #5, #6, #7, #9, #10, #12, #15, #16 from security audit.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Enforce SET search_path = public, pg_temp on all SECURITY DEFINER helpers
--    and revoke active sessions on account deletion or privilege revocation (#10, #12)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION internal.is_admin()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = public, pg_temp
AS $function$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND is_admin = TRUE
  );
END;
$function$;

CREATE OR REPLACE FUNCTION internal.check_workspace_access(ws_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = public, pg_temp
AS $function$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND (is_admin = TRUE OR (is_approved = TRUE AND ws_id = ANY(allowed_workspaces)))
  );
END;
$function$;

CREATE OR REPLACE FUNCTION private.is_admin()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = public, pg_temp
AS $function$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND is_admin = TRUE
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_audit_log()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = public, pg_temp
AS $function$
DECLARE
  v_user_id UUID;
  v_user_email TEXT;
  v_record_id TEXT;
BEGIN
  v_user_id := (SELECT auth.uid());
  v_user_email := (SELECT auth.jwt() ->> 'email');
  v_record_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.id::TEXT ELSE NEW.id::TEXT END;

  INSERT INTO public.audit_logs (table_name, action, record_id, user_id, user_email, old_data, new_data)
  VALUES (
    TG_TABLE_NAME,
    TG_OP,
    v_record_id,
    v_user_id,
    v_user_email,
    CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE to_jsonb(OLD) END,
    CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE to_jsonb(NEW) END
  );

  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$function$;

-- ----------------------------------------------------------------------------
-- 2. Enforce global_config.allow_registration server-side on signup (#7)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = public, pg_temp
AS $function$
DECLARE
  v_allow_reg jsonb;
BEGIN
  SELECT value INTO v_allow_reg
  FROM public.global_config
  WHERE key = 'allow_registration';

  IF v_allow_reg IS NOT NULL AND (
    v_allow_reg = 'false'::jsonb
    OR lower(trim(both '"' from v_allow_reg::text)) = 'false'
  ) THEN
    RAISE EXCEPTION 'Los registros están cerrados actualmente.'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    cedula_type,
    cedula_number,
    workspace_id,
    is_admin,
    is_approved,
    allowed_workspaces
  )
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'cedula_type', 'V'),
    NEW.raw_user_meta_data->>'cedula_number',
    'minutasdb',
    FALSE,
    FALSE,
    '{}'::text[]
  );

  UPDATE auth.users
  SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object(
    'is_admin', false,
    'is_approved', false
  )
  WHERE id = NEW.id;

  RETURN NEW;
END;
$function$;

-- Sync app_metadata and revoke sessions when approval or admin privileges are revoked (#10, #12)
CREATE OR REPLACE FUNCTION public.sync_profile_to_app_metadata()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = public, pg_temp
AS $function$
BEGIN
  UPDATE auth.users
  SET raw_app_meta_data = COALESCE(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object(
    'is_admin', NEW.is_admin,
    'is_approved', NEW.is_approved
  )
  WHERE id = NEW.id;

  -- Revoke active refresh sessions when an account is unapproved or demoted from admin
  IF (OLD.is_approved IS TRUE AND NEW.is_approved IS NOT TRUE)
     OR (OLD.is_admin IS TRUE AND NEW.is_admin IS NOT TRUE) THEN
    DELETE FROM auth.sessions WHERE user_id = NEW.id;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.delete_user_account(target_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = public, pg_temp
AS $function$
BEGIN
  IF NOT internal.is_admin() THEN
    RAISE EXCEPTION 'Solo los administradores pueden eliminar cuentas de usuario.';
  END IF;

  IF target_user_id = (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'No puedes eliminar tu propia cuenta de administrador.';
  END IF;

  -- Revoke active sessions immediately before removing the account
  DELETE FROM auth.sessions WHERE user_id = target_user_id;
  DELETE FROM auth.users WHERE id = target_user_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_audit_log() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user_profile() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_profile_to_app_metadata() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.delete_user_account(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_user_account(uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. Drop legacy unused/insecure RPC functions in public (#10)
-- ----------------------------------------------------------------------------

DROP FUNCTION IF EXISTS public.user_workspace_code();
DROP FUNCTION IF EXISTS public.get_all_users();
DROP FUNCTION IF EXISTS public.update_user_metadata(uuid, jsonb);
DROP FUNCTION IF EXISTS public.suspend_user(uuid);
DROP FUNCTION IF EXISTS public.unsuspend_user(uuid);
DROP FUNCTION IF EXISTS public.delete_user(uuid);
DROP FUNCTION IF EXISTS public.delete_user_by_admin(uuid);
DROP FUNCTION IF EXISTS public.suspend_user_by_admin(uuid);
DROP FUNCTION IF EXISTS public.verify_user_by_admin(uuid, text);
DROP FUNCTION IF EXISTS public.update_user_name(uuid, text);
DROP FUNCTION IF EXISTS public.handle_new_user();
DROP FUNCTION IF EXISTS public.handle_new_workspace();
DROP FUNCTION IF EXISTS public.get_my_workspace();
DROP FUNCTION IF EXISTS public.is_admin();

-- ----------------------------------------------------------------------------
-- 4. Restrict public.templates SELECT to approved authenticated users (#5)
-- ----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Permitir lectura pública de plantillas" ON public.templates;
CREATE POLICY "Lectura de plantillas para usuarios aprobados"
  ON public.templates
  AS PERMISSIVE
  FOR SELECT
  TO authenticated
  USING (
    internal.is_admin()
    OR (
      EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = (SELECT auth.uid())
          AND profiles.is_approved = true
      )
      AND (
        workspace_id IS NULL
        OR internal.check_workspace_access(workspace_id)
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 5. Lock down sync_channels and sync_reports against cross-user enumeration/injection (#6)
-- ----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Permitir lectura general de canales" ON public.sync_channels;
CREATE POLICY "Lectura de canales reservada al dueño o admin"
  ON public.sync_channels
  AS PERMISSIVE
  FOR SELECT
  TO authenticated
  USING (
    internal.is_admin()
    OR (
      (SELECT auth.uid()) = owner_user_id
      AND EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = (SELECT auth.uid())
          AND profiles.is_approved = true
      )
    )
  );

DROP POLICY IF EXISTS "Permitir envío de reportes o admin" ON public.sync_reports;
CREATE POLICY "Permitir envío de reportes al dueño del canal o admin"
  ON public.sync_reports
  AS PERMISSIVE
  FOR INSERT
  TO authenticated
  WITH CHECK (
    internal.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.sync_channels
      JOIN public.profiles ON profiles.id = (SELECT auth.uid()) AND profiles.is_approved = true
      WHERE sync_channels.id = sync_reports.channel_id
        AND sync_channels.owner_user_id = (SELECT auth.uid())
    )
  );

-- ----------------------------------------------------------------------------
-- 6. Scope global_config SELECT so public keys are readable pre-login (#7)
-- ----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Lectura pública autenticada de configuración" ON public.global_config;

CREATE POLICY "Lectura pública de flags no sensibles de configuración"
  ON public.global_config
  AS PERMISSIVE
  FOR SELECT
  TO anon, authenticated
  USING (key IN ('allow_registration', 'maintenance_mode'));

CREATE POLICY "Lectura completa de configuración para usuarios aprobados"
  ON public.global_config
  AS PERMISSIVE
  FOR SELECT
  TO authenticated
  USING (
    internal.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = (SELECT auth.uid())
        AND profiles.is_approved = true
    )
  );

-- ----------------------------------------------------------------------------
-- 7. Make audit_logs append-only and attach audit triggers (#15)
-- ----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Solo admins ven actividad" ON public.audit_logs;
CREATE POLICY "Solo admins leen audit_logs"
  ON public.audit_logs
  AS PERMISSIVE
  FOR SELECT
  TO authenticated
  USING (internal.is_admin());

DROP TRIGGER IF EXISTS tr_audit_profiles ON public.profiles;
CREATE TRIGGER tr_audit_profiles
  AFTER INSERT OR UPDATE OR DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.create_audit_log();

DROP TRIGGER IF EXISTS tr_audit_workspaces ON public.workspaces;
CREATE TRIGGER tr_audit_workspaces
  AFTER INSERT OR UPDATE OR DELETE ON public.workspaces
  FOR EACH ROW EXECUTE FUNCTION public.create_audit_log();

DROP TRIGGER IF EXISTS tr_audit_global_config ON public.global_config;
CREATE TRIGGER tr_audit_global_config
  AFTER INSERT OR UPDATE OR DELETE ON public.global_config
  FOR EACH ROW EXECUTE FUNCTION public.create_audit_log();

-- ----------------------------------------------------------------------------
-- 8. Fix public.feedback RLS so approved users can submit feedback (#16)
-- ----------------------------------------------------------------------------

DROP POLICY IF EXISTS "Solo admins ven actividad" ON public.feedback;

CREATE POLICY "Solo admins leen feedback"
  ON public.feedback
  AS PERMISSIVE
  FOR SELECT
  TO authenticated
  USING (internal.is_admin());

CREATE POLICY "Solo admins eliminan feedback"
  ON public.feedback
  AS PERMISSIVE
  FOR DELETE
  TO authenticated
  USING (internal.is_admin());

CREATE POLICY "Usuarios aprobados pueden enviar feedback"
  ON public.feedback
  AS PERMISSIVE
  FOR INSERT
  TO authenticated
  WITH CHECK (
    internal.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = (SELECT auth.uid())
        AND profiles.is_approved = true
    )
  );

-- ----------------------------------------------------------------------------
-- 9. Make activity-images bucket private with strict MIME and size limits (#4)
-- ----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'activity-images',
  'activity-images',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Authenticated can list own images" ON storage.objects;
DROP POLICY IF EXISTS "Usuarios autenticados pueden ver sus propios objetos" ON storage.objects;

CREATE POLICY "Usuarios aprobados leen imágenes de sus workspaces"
  ON storage.objects
  AS PERMISSIVE
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'activity-images'::text
    AND (
      internal.is_admin()
      OR owner = (SELECT auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = (SELECT auth.uid())
          AND profiles.is_approved = true
          AND (
            (storage.foldername(name))[1] = ANY(profiles.allowed_workspaces)
            OR (storage.foldername(name))[1] = (SELECT auth.uid())::text
          )
      )
    )
  );

-- ----------------------------------------------------------------------------
-- 10. Least-privilege table grants: revoke anon ALL and authenticated TRUNCATE (#9)
-- ----------------------------------------------------------------------------

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE TRUNCATE, TRIGGER, REFERENCES ON ALL TABLES IN SCHEMA public FROM authenticated;

-- Allow anon strictly to read RLS-filtered public config flags (allow_registration, maintenance_mode)
GRANT SELECT ON TABLE public.global_config TO anon;

-- Ensure audit_logs cannot be written/modified directly via Data API by authenticated users
REVOKE INSERT, UPDATE, DELETE ON TABLE public.audit_logs FROM authenticated;
