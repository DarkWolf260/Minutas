-- ============================================================================
-- Security Hardening, Server-Side Replication Timestamps & Composite Indexes
-- Addresses findings #2, #4, #5, #8 from the project audit.
-- ============================================================================

-- 1. Never trust client-supplied workspace_id or is_admin during signup (#2)
CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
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

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, workspace_id, email, is_admin, is_approved, allowed_workspaces)
  VALUES (
    NEW.id,
    'minutasdb',
    NEW.email,
    FALSE,
    FALSE,
    '{}'::text[]
  );
  RETURN NEW;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user_profile() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- 2. Require is_approved = true across workspace access helpers and RLS (#2)
CREATE OR REPLACE FUNCTION internal.check_workspace_access(ws_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND (is_admin = TRUE OR (is_approved = TRUE AND ws_id = ANY(allowed_workspaces)))
  );
END;
$function$;

DROP POLICY IF EXISTS "Lectura segmentada de workspaces" ON public.workspaces;
CREATE POLICY "Lectura segmentada de workspaces"
  ON public.workspaces
  AS PERMISSIVE
  FOR SELECT
  TO authenticated
  USING (
    internal.is_admin()
    OR (
      id IN (
        SELECT unnest(profiles.allowed_workspaces)
        FROM public.profiles
        WHERE profiles.id = (SELECT auth.uid())
          AND profiles.is_approved = true
      )
    )
  );

DROP POLICY IF EXISTS "Permitir lectura general de canales" ON public.sync_channels;
CREATE POLICY "Permitir lectura general de canales"
  ON public.sync_channels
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

DROP POLICY IF EXISTS "Permitir insercion de canales" ON public.sync_channels;
CREATE POLICY "Permitir insercion de canales"
  ON public.sync_channels
  AS PERMISSIVE
  FOR INSERT
  TO authenticated
  WITH CHECK (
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
CREATE POLICY "Permitir envío de reportes o admin"
  ON public.sync_reports
  AS PERMISSIVE
  FOR INSERT
  TO authenticated
  WITH CHECK (
    internal.is_admin()
    OR (
      EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = (SELECT auth.uid())
          AND profiles.is_approved = true
      )
      AND EXISTS (
        SELECT 1 FROM public.sync_channels
        WHERE sync_channels.id = sync_reports.channel_id
      )
    )
  );

-- Scope Storage uploads to approved users within their allowed workspaces (#2, #5)
DROP POLICY IF EXISTS "Usuarios autenticados pueden subir imágenes" ON storage.objects;
CREATE POLICY "Usuarios autenticados pueden subir imágenes"
  ON storage.objects
  AS PERMISSIVE
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'activity-images'::text
    AND (
      internal.is_admin()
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

-- 3. Admin-only RPC to fully remove auth.users (and cascade public.profiles) (#2)
CREATE OR REPLACE FUNCTION public.delete_user_account(target_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NOT internal.is_admin() THEN
    RAISE EXCEPTION 'Solo los administradores pueden eliminar cuentas de usuario.';
  END IF;

  IF target_user_id = (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'No puedes eliminar tu propia cuenta de administrador.';
  END IF;

  DELETE FROM auth.users WHERE id = target_user_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_user_account(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_user_account(uuid) TO authenticated;

-- 4. Server-authoritative modified timestamps to eliminate client clock skew (#4)
CREATE OR REPLACE FUNCTION public.set_server_modified_timestamptz()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  NEW.modified := clock_timestamp();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_server_modified_text()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  NEW.modified := to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  RETURN NEW;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.set_server_modified_timestamptz() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_server_modified_text() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tr_personnel_server_modified ON public.personnel;
CREATE TRIGGER tr_personnel_server_modified
  BEFORE INSERT OR UPDATE ON public.personnel
  FOR EACH ROW EXECUTE FUNCTION public.set_server_modified_timestamptz();

DROP TRIGGER IF EXISTS tr_reports_server_modified ON public.reports;
CREATE TRIGGER tr_reports_server_modified
  BEFORE INSERT OR UPDATE ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.set_server_modified_timestamptz();

DROP TRIGGER IF EXISTS tr_lookups_server_modified ON public.lookups;
CREATE TRIGGER tr_lookups_server_modified
  BEFORE INSERT OR UPDATE ON public.lookups
  FOR EACH ROW EXECUTE FUNCTION public.set_server_modified_timestamptz();

DROP TRIGGER IF EXISTS tr_configs_server_modified ON public.configs;
CREATE TRIGGER tr_configs_server_modified
  BEFORE INSERT OR UPDATE ON public.configs
  FOR EACH ROW EXECUTE FUNCTION public.set_server_modified_timestamptz();

DROP TRIGGER IF EXISTS tr_history_server_modified ON public.history;
CREATE TRIGGER tr_history_server_modified
  BEFORE INSERT OR UPDATE ON public.history
  FOR EACH ROW EXECUTE FUNCTION public.set_server_modified_timestamptz();

DROP TRIGGER IF EXISTS tr_templates_server_modified ON public.templates;
CREATE TRIGGER tr_templates_server_modified
  BEFORE INSERT OR UPDATE ON public.templates
  FOR EACH ROW EXECUTE FUNCTION public.set_server_modified_text();

-- 5. Composite indexes matching RxDB replication cursor (workspace_id, modified, id) (#8)
CREATE INDEX IF NOT EXISTS idx_reports_ws_modified_id
  ON public.reports (workspace_id, modified, id);

CREATE INDEX IF NOT EXISTS idx_history_ws_modified_id
  ON public.history (workspace_id, modified, id);

CREATE INDEX IF NOT EXISTS idx_configs_ws_modified_id
  ON public.configs (workspace_id, modified, id);

CREATE INDEX IF NOT EXISTS idx_lookups_ws_modified_id
  ON public.lookups (workspace_id, modified, id);

CREATE INDEX IF NOT EXISTS idx_personnel_ws_modified_id
  ON public.personnel (workspace_id, modified, id);

CREATE INDEX IF NOT EXISTS idx_templates_modified_id
  ON public.templates (modified, id);
