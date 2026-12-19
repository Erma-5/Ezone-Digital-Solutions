-- EZON Digital Solutions – Supabase PostgreSQL Schema & Row-Level Security
-- Run this script once in your Supabase SQL Editor before running supabase/seed.sql.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Keep privileged RLS helpers out of the Data API-exposed public schema
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- 1. Authorized Admins Table (linked to Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  admin_key text UNIQUE,
  name text,
  role_title text,
  admin_role text NOT NULL DEFAULT 'admin' CHECK (admin_role IN ('superadmin', 'admin')),
  telegram text,
  specialties text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ADD COLUMN IF NOT EXISTS admin_key text;
ALTER TABLE public.admin_users ADD COLUMN IF NOT EXISTS name text;
ALTER TABLE public.admin_users ADD COLUMN IF NOT EXISTS role_title text;
ALTER TABLE public.admin_users ADD COLUMN IF NOT EXISTS admin_role text NOT NULL DEFAULT 'admin';
ALTER TABLE public.admin_users ADD COLUMN IF NOT EXISTS telegram text;
ALTER TABLE public.admin_users ADD COLUMN IF NOT EXISTS specialties text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.admin_users ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Legacy single-admin policy is replaced below after private.is_superadmin() is defined
DROP POLICY IF EXISTS "Admins can view own admin record" ON public.admin_users;

-- 1b. Admin Routing & Team Directory (seeded with EZON leads; Superadmin-managed)
CREATE TABLE IF NOT EXISTS public.admin_directory (
  admin_key text PRIMARY KEY CHECK (admin_key ~ '^[a-z0-9_-]{2,40}$'),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
  role_title text NOT NULL CHECK (char_length(role_title) BETWEEN 2 AND 140),
  admin_role text NOT NULL DEFAULT 'admin' CHECK (admin_role IN ('superadmin', 'admin')),
  email text NOT NULL UNIQUE CHECK (char_length(email) BETWEEN 5 AND 160),
  telegram text,
  specialties text[] NOT NULL DEFAULT '{}',
  superadmin_alert_mode text NOT NULL DEFAULT 'all' CHECK (superadmin_alert_mode IN ('all', 'daily')),
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.admin_directory (admin_key, name, role_title, admin_role, email, telegram, specialties, superadmin_alert_mode, is_active)
VALUES
  (
    'ermias',
    'Ermias Gesgis',
    'Full-Stack Web Developer (Technical Assistant)',
    'superadmin',
    'ermiasgesgis@gmail.com',
    '@Orthopia_EG',
    ARRAY['Website design and development', 'Frontend and backend development', 'E-commerce development', 'Software & custom web applications'],
    'all',
    true
  ),
  (
    'abdurahman',
    'Abdurahman',
    'Marketing & Business Manager',
    'admin',
    'abdu438801@gmail.com',
    '@ilahi_y',
    ARRAY['Digital marketing and advertising', 'Business development', 'Client relations and management', 'Marketing strategy'],
    'all',
    true
  ),
  (
    'abel',
    'Abel',
    'Video Editor & Photographer',
    'admin',
    'phetrosabel4@gmail.com',
    '@GRACEFOR',
    ARRAY['Video editing and production', 'Photography and videography', 'Promotional video creation'],
    'all',
    true
  ),
  (
    'fikadu',
    'Fikadu',
    'Social Media Manager',
    'admin',
    'fikaduindrias@gmail.com',
    '@Fikading',
    ARRAY['Social media account management', 'Content planning and scheduling', 'Audience engagement'],
    'all',
    true
  )
ON CONFLICT (admin_key) DO NOTHING;

-- Backfill metadata on any pre-existing Superadmin / Admin rows by email
UPDATE public.admin_users au
SET admin_key = COALESCE(au.admin_key, ad.admin_key),
    name = COALESCE(au.name, ad.name),
    role_title = COALESCE(au.role_title, ad.role_title),
    admin_role = CASE WHEN lower(au.email) = 'ermiasgesgis@gmail.com' THEN 'superadmin' ELSE COALESCE(au.admin_role, ad.admin_role) END,
    telegram = COALESCE(au.telegram, ad.telegram),
    specialties = CASE WHEN array_length(au.specialties, 1) IS NULL THEN ad.specialties ELSE au.specialties END
FROM public.admin_directory ad
WHERE lower(au.email) = lower(ad.email);

-- Security-definer helpers ensuring RLS checks never depend on client-mutable user metadata
CREATE OR REPLACE FUNCTION private.current_admin_key()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT COALESCE(
    au.admin_key,
    ad.admin_key,
    CASE
      WHEN lower(au.email) = 'ermiasgesgis@gmail.com' THEN 'ermias'
      WHEN lower(au.email) = 'abdu438801@gmail.com' THEN 'abdurahman'
      WHEN lower(au.email) = 'phetrosabel4@gmail.com' THEN 'abel'
      WHEN lower(au.email) = 'fikaduindrias@gmail.com' THEN 'fikadu'
      ELSE lower(split_part(au.email, '@', 1))
    END
  )
  FROM public.admin_users au
  LEFT JOIN public.admin_directory ad ON lower(ad.email) = lower(au.email)
  WHERE au.user_id = auth.uid() AND au.is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.admin_users au
    WHERE au.user_id = auth.uid() AND au.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION private.is_superadmin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.admin_users au
    LEFT JOIN public.admin_directory ad ON lower(ad.email) = lower(au.email)
    WHERE au.user_id = auth.uid()
      AND au.is_active = true
      AND (
        au.admin_role = 'superadmin'
        OR ad.admin_role = 'superadmin'
        OR lower(au.email) = 'ermiasgesgis@gmail.com'
      )
  );
$$;

REVOKE ALL ON FUNCTION private.current_admin_key() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.is_superadmin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.current_admin_key() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_superadmin() TO authenticated;

DROP POLICY IF EXISTS "Admins can view own admin record" ON public.admin_users;
DROP POLICY IF EXISTS "Superadmin views all admin_users" ON public.admin_users;
DROP POLICY IF EXISTS "Admins can view admin_users" ON public.admin_users;
CREATE POLICY "Admins can view admin_users"
  ON public.admin_users FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id OR (select private.is_superadmin()));

DROP POLICY IF EXISTS "Superadmin manages admin_users" ON public.admin_users;
DROP POLICY IF EXISTS "Superadmin inserts admin_users" ON public.admin_users;
CREATE POLICY "Superadmin inserts admin_users"
  ON public.admin_users FOR INSERT TO authenticated
  WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Superadmin updates admin_users" ON public.admin_users;
CREATE POLICY "Superadmin updates admin_users"
  ON public.admin_users FOR UPDATE TO authenticated
  USING ((select private.is_superadmin()))
  WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Superadmin deletes admin_users" ON public.admin_users;
CREATE POLICY "Superadmin deletes admin_users"
  ON public.admin_users FOR DELETE TO authenticated
  USING ((select private.is_superadmin()));

ALTER TABLE public.admin_directory ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read admin_directory" ON public.admin_directory;
CREATE POLICY "Admins read admin_directory"
  ON public.admin_directory FOR SELECT TO authenticated
  USING ((select private.is_admin()));

DROP POLICY IF EXISTS "Superadmin manages admin_directory" ON public.admin_directory;
DROP POLICY IF EXISTS "Superadmin inserts admin_directory" ON public.admin_directory;
CREATE POLICY "Superadmin inserts admin_directory"
  ON public.admin_directory FOR INSERT TO authenticated
  WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Superadmin updates admin_directory" ON public.admin_directory;
CREATE POLICY "Superadmin updates admin_directory"
  ON public.admin_directory FOR UPDATE TO authenticated
  USING ((select private.is_superadmin()))
  WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Superadmin deletes admin_directory" ON public.admin_directory;
CREATE POLICY "Superadmin deletes admin_directory"
  ON public.admin_directory FOR DELETE TO authenticated
  USING ((select private.is_superadmin()));

-- 2. Projects (powers Home Featured Projects & Our Work)
CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (char_length(category) BETWEEN 1 AND 60),
  icon text NOT NULL DEFAULT 'web' CHECK (icon IN ('store', 'campaign', 'video', 'photo', 'social', 'web')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 140),
  description text NOT NULL CHECK (char_length(description) BETWEEN 5 AND 800),
  tags text[] NOT NULL DEFAULT '{}',
  service text NOT NULL DEFAULT 'Web Development & E-commerce',
  highlights text[] NOT NULL DEFAULT '{}',
  image_url text,
  industry text,
  live_url text,
  case_study_url text,
  is_featured boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS industry text;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS live_url text;
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS case_study_url text;

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read projects" ON public.projects;
CREATE POLICY "Public read projects"
  ON public.projects FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admins insert projects" ON public.projects;
CREATE POLICY "Admins insert projects"
  ON public.projects FOR INSERT TO authenticated WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins update projects" ON public.projects;
CREATE POLICY "Admins update projects"
  ON public.projects FOR UPDATE TO authenticated USING ((select private.is_superadmin())) WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins delete projects" ON public.projects;
CREATE POLICY "Admins delete projects"
  ON public.projects FOR DELETE TO authenticated USING ((select private.is_superadmin()));

-- 3. Services
CREATE TABLE IF NOT EXISTS public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  icon text NOT NULL DEFAULT '✨',
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 120),
  summary text NOT NULL CHECK (char_length(summary) BETWEEN 5 AND 500),
  benefits text[] NOT NULL DEFAULT '{}',
  offerings text[] NOT NULL DEFAULT '{}',
  default_message text NOT NULL DEFAULT '',
  message_options jsonb NOT NULL DEFAULT '[]'::jsonb,
  image_url text,
  ideal_for text,
  scope_deliverables text[] NOT NULL DEFAULT '{}',
  typical_timeline text,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.services ADD COLUMN IF NOT EXISTS ideal_for text;
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS scope_deliverables text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS typical_timeline text;

ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read services" ON public.services;
CREATE POLICY "Public read services"
  ON public.services FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admins insert services" ON public.services;
CREATE POLICY "Admins insert services"
  ON public.services FOR INSERT TO authenticated WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins update services" ON public.services;
CREATE POLICY "Admins update services"
  ON public.services FOR UPDATE TO authenticated USING ((select private.is_superadmin())) WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins delete services" ON public.services;
CREATE POLICY "Admins delete services"
  ON public.services FOR DELETE TO authenticated USING ((select private.is_superadmin()));

-- 4. Insights / Articles
CREATE TABLE IF NOT EXISTS public.insights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (char_length(category) BETWEEN 1 AND 80),
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 160),
  description text NOT NULL CHECK (char_length(description) BETWEEN 5 AND 2000),
  body text,
  image_url text,
  tags text[] NOT NULL DEFAULT '{}',
  published_at text,
  read_time text,
  is_featured boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.insights ADD COLUMN IF NOT EXISTS body text;
ALTER TABLE public.insights ADD COLUMN IF NOT EXISTS image_url text;
ALTER TABLE public.insights ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.insights ADD COLUMN IF NOT EXISTS published_at text;
ALTER TABLE public.insights ADD COLUMN IF NOT EXISTS read_time text;
ALTER TABLE public.insights ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;

ALTER TABLE public.insights ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read insights" ON public.insights;
CREATE POLICY "Public read insights"
  ON public.insights FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admins insert insights" ON public.insights;
CREATE POLICY "Admins insert insights"
  ON public.insights FOR INSERT TO authenticated WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins update insights" ON public.insights;
CREATE POLICY "Admins update insights"
  ON public.insights FOR UPDATE TO authenticated USING ((select private.is_superadmin())) WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins delete insights" ON public.insights;
CREATE POLICY "Admins delete insights"
  ON public.insights FOR DELETE TO authenticated USING ((select private.is_superadmin()));

-- 5. Team Members
CREATE TABLE IF NOT EXISTS public.team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 100),
  role text NOT NULL CHECK (char_length(role) BETWEEN 2 AND 120),
  specialty text NOT NULL CHECK (char_length(specialty) BETWEEN 2 AND 400),
  email text,
  telegram text,
  photo_url text,
  bio text NOT NULL DEFAULT '',
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read team_members" ON public.team_members;
CREATE POLICY "Public read team_members"
  ON public.team_members FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admins insert team_members" ON public.team_members;
CREATE POLICY "Admins insert team_members"
  ON public.team_members FOR INSERT TO authenticated WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins update team_members" ON public.team_members;
CREATE POLICY "Admins update team_members"
  ON public.team_members FOR UPDATE TO authenticated USING ((select private.is_superadmin())) WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins delete team_members" ON public.team_members;
CREATE POLICY "Admins delete team_members"
  ON public.team_members FOR DELETE TO authenticated USING ((select private.is_superadmin()));

-- 6. Contact & Site Settings
CREATE TABLE IF NOT EXISTS public.site_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_email text NOT NULL,
  phone text NOT NULL,
  location text NOT NULL,
  working_hours text NOT NULL,
  telegram_url text NOT NULL,
  telegram_handle text NOT NULL,
  tiktok_url text NOT NULL,
  tiktok_handle text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read site_settings" ON public.site_settings;
CREATE POLICY "Public read site_settings"
  ON public.site_settings FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admins insert site_settings" ON public.site_settings;
CREATE POLICY "Admins insert site_settings"
  ON public.site_settings FOR INSERT TO authenticated WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins update site_settings" ON public.site_settings;
CREATE POLICY "Admins update site_settings"
  ON public.site_settings FOR UPDATE TO authenticated USING ((select private.is_superadmin())) WITH CHECK ((select private.is_superadmin()));

-- 6b. Service Bundles
CREATE TABLE IF NOT EXISTS public.service_bundles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 120),
  description text NOT NULL CHECK (char_length(description) BETWEEN 5 AND 600),
  included text[] NOT NULL DEFAULT '{}',
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.service_bundles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read service_bundles" ON public.service_bundles;
CREATE POLICY "Public read service_bundles"
  ON public.service_bundles FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admins insert service_bundles" ON public.service_bundles;
CREATE POLICY "Admins insert service_bundles"
  ON public.service_bundles FOR INSERT TO authenticated WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins update service_bundles" ON public.service_bundles;
CREATE POLICY "Admins update service_bundles"
  ON public.service_bundles FOR UPDATE TO authenticated USING ((select private.is_superadmin())) WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins delete service_bundles" ON public.service_bundles;
CREATE POLICY "Admins delete service_bundles"
  ON public.service_bundles FOR DELETE TO authenticated USING ((select private.is_superadmin()));

-- 6c. Engagement Models ("Ways to Work With Us")
CREATE TABLE IF NOT EXISTS public.engagement_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  icon text NOT NULL DEFAULT 'project' CHECK (icon IN ('project', 'retainer', 'custom')),
  title text NOT NULL CHECK (char_length(title) BETWEEN 2 AND 120),
  description text NOT NULL CHECK (char_length(description) BETWEEN 5 AND 600),
  points text[] NOT NULL DEFAULT '{}',
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.engagement_models ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read engagement_models" ON public.engagement_models;
CREATE POLICY "Public read engagement_models"
  ON public.engagement_models FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admins insert engagement_models" ON public.engagement_models;
CREATE POLICY "Admins insert engagement_models"
  ON public.engagement_models FOR INSERT TO authenticated WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins update engagement_models" ON public.engagement_models;
CREATE POLICY "Admins update engagement_models"
  ON public.engagement_models FOR UPDATE TO authenticated USING ((select private.is_superadmin())) WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins delete engagement_models" ON public.engagement_models;
CREATE POLICY "Admins delete engagement_models"
  ON public.engagement_models FOR DELETE TO authenticated USING ((select private.is_superadmin()));

-- 6d. Services FAQ
CREATE TABLE IF NOT EXISTS public.services_faq (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question text NOT NULL CHECK (char_length(question) BETWEEN 4 AND 300),
  answer text NOT NULL CHECK (char_length(answer) BETWEEN 5 AND 1500),
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.services_faq ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read services_faq" ON public.services_faq;
CREATE POLICY "Public read services_faq"
  ON public.services_faq FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admins insert services_faq" ON public.services_faq;
CREATE POLICY "Admins insert services_faq"
  ON public.services_faq FOR INSERT TO authenticated WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins update services_faq" ON public.services_faq;
CREATE POLICY "Admins update services_faq"
  ON public.services_faq FOR UPDATE TO authenticated USING ((select private.is_superadmin())) WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins delete services_faq" ON public.services_faq;
CREATE POLICY "Admins delete services_faq"
  ON public.services_faq FOR DELETE TO authenticated USING ((select private.is_superadmin()));

-- 6e. Flexible CMS Content Sections (Home, About, Process, Contact FAQ & Page Copy)
CREATE TABLE IF NOT EXISTS public.site_content (
  key text PRIMARY KEY CHECK (key ~ '^[a-z0-9_]{2,60}$'),
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.site_content ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read site_content" ON public.site_content;
CREATE POLICY "Public read site_content"
  ON public.site_content FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admins insert site_content" ON public.site_content;
CREATE POLICY "Admins insert site_content"
  ON public.site_content FOR INSERT TO authenticated WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins update site_content" ON public.site_content;
CREATE POLICY "Admins update site_content"
  ON public.site_content FOR UPDATE TO authenticated USING ((select private.is_superadmin())) WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins delete site_content" ON public.site_content;
CREATE POLICY "Admins delete site_content"
  ON public.site_content FOR DELETE TO authenticated USING ((select private.is_superadmin()));

-- 6f. Client Service Requests & Automatic Request Routing
CREATE TABLE IF NOT EXISTS public.service_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
  email text NOT NULL CHECK (char_length(trim(email)) BETWEEN 5 AND 160),
  phone text,
  organization text,
  service text NOT NULL CHECK (char_length(trim(service)) BETWEEN 2 AND 140),
  budget text,
  message text NOT NULL CHECK (char_length(trim(message)) BETWEEN 10 AND 5000),
  assigned_admin text NOT NULL DEFAULT 'ermias',
  cc_admins text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'In Review', 'Contacted', 'Closed')),
  read_by_admin boolean NOT NULL DEFAULT false,
  read_by_superadmin boolean NOT NULL DEFAULT false,
  email_status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_service_requests_assigned_status_created
  ON public.service_requests (assigned_admin, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_service_requests_created
  ON public.service_requests (created_at DESC);

-- 6g. Admin Tasks (assigned by Superadmin to Admins, standalone or linked to a Service Request)
CREATE TABLE IF NOT EXISTS public.admin_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 2 AND 180),
  description text NOT NULL DEFAULT '',
  assigned_to text NOT NULL,
  assigned_by text NOT NULL DEFAULT 'ermias',
  related_request_id uuid REFERENCES public.service_requests(id) ON DELETE SET NULL,
  priority text NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High')),
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'In Progress', 'Completed')),
  due_date date,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Upgrade priority constraint safely if admin_tasks existed previously
UPDATE public.admin_tasks SET priority = 'Medium' WHERE priority = 'Normal';
UPDATE public.admin_tasks SET priority = 'High' WHERE priority = 'Urgent';
ALTER TABLE public.admin_tasks DROP CONSTRAINT IF EXISTS admin_tasks_priority_check;
ALTER TABLE public.admin_tasks ADD CONSTRAINT admin_tasks_priority_check CHECK (priority IN ('Low', 'Medium', 'High'));
ALTER TABLE public.admin_tasks ALTER COLUMN priority SET DEFAULT 'Medium';

CREATE INDEX IF NOT EXISTS idx_admin_tasks_assigned_status_created
  ON public.admin_tasks (assigned_to, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_tasks_related_request
  ON public.admin_tasks (related_request_id);

-- 6h. Unified Per-Admin Notifications Table (covers Client Requests & Assigned Tasks)
CREATE TABLE IF NOT EXISTS public.admin_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid REFERENCES public.service_requests(id) ON DELETE CASCADE,
  task_id uuid REFERENCES public.admin_tasks(id) ON DELETE CASCADE,
  recipient_admin text NOT NULL,
  notification_role text NOT NULL DEFAULT 'assigned' CHECK (notification_role IN ('assigned', 'cc', 'superadmin_copy')),
  notification_type text NOT NULL DEFAULT 'new_request' CHECK (notification_type IN ('new_request', 'request_assigned', 'task_assigned', 'task_reassigned')),
  title text NOT NULL,
  preview text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_notifications ALTER COLUMN request_id DROP NOT NULL;
ALTER TABLE public.admin_notifications ADD COLUMN IF NOT EXISTS task_id uuid REFERENCES public.admin_tasks(id) ON DELETE CASCADE;
ALTER TABLE public.admin_notifications ADD COLUMN IF NOT EXISTS notification_type text NOT NULL DEFAULT 'new_request';
ALTER TABLE public.admin_notifications DROP CONSTRAINT IF EXISTS admin_notifications_notification_type_check;
ALTER TABLE public.admin_notifications
  ADD CONSTRAINT admin_notifications_notification_type_check
  CHECK (notification_type IN (
    'new_request',
    'request_assigned',
    'request_status_changed',
    'task_assigned',
    'task_reassigned',
    'task_status_changed',
    'admin_linked',
    'admin_unlinked'
  ));

-- Allow multiple chronological audit/activity entries (routing -> assignment -> status updates)
ALTER TABLE public.admin_notifications DROP CONSTRAINT IF EXISTS admin_notifications_request_id_recipient_admin_key;
DROP INDEX IF EXISTS public.uq_admin_notif_req_recipient;
DROP INDEX IF EXISTS public.uq_admin_notif_task_recipient;
CREATE INDEX IF NOT EXISTS idx_admin_notifications_recipient_read_created
  ON public.admin_notifications (recipient_admin, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_request_id
  ON public.admin_notifications (request_id);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_task_id
  ON public.admin_notifications (task_id);

-- Deterministic Server-Side Request Routing Rules
CREATE OR REPLACE FUNCTION private.compute_request_routing(p_service text, p_message text)
RETURNS TABLE(assigned_admin text, cc_admins text[])
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_svc text := lower(COALESCE(p_service, ''));
  v_msg text := lower(COALESCE(p_message, ''));
  v_assigned text := 'ermias';
  v_cc text[] := '{}';
BEGIN
  IF v_svc ~ '\y(multiple|not sure|other|initial consultation)\y' THEN
    v_assigned := 'ermias';
    IF v_msg ~ '\y(digital marketing|marketing|advertising|business development|client relations|marketing strategy|campaigns?|paid ads?|seo|leads?)\y' THEN
      v_cc := array_append(v_cc, 'abdurahman');
    END IF;
    IF v_msg ~ '\y(videos?|photos?|photography|videography|promotional videos?|production|motion graphics|shoots?|cameras?|films?|reels?)\y' THEN
      v_cc := array_append(v_cc, 'abel');
    END IF;
    IF v_msg ~ '\y(social media|content planning|content creation|audience engagement|scheduling|content calendars?|community|copywriting)\y' THEN
      v_cc := array_append(v_cc, 'fikadu');
    END IF;
  ELSIF v_svc ~ '\y(web|e-commerce|ecommerce|software|websites?|frontend|backend|full-stack|fullstack|apps?|storefronts?)\y' THEN
    v_assigned := 'ermias';
  ELSIF v_svc ~ '\y(digital marketing|marketing|advertising|business development|client relations|marketing strategy|campaigns?|ads|seo)\y' THEN
    v_assigned := 'abdurahman';
  ELSIF v_svc ~ '\y(videos?|photos?|photography|videography|promotional|production|shoots?|cameras?|films?)\y' THEN
    v_assigned := 'abel';
  ELSIF v_svc ~ '\y(social media|social|content|audience|engagement|planning|scheduling|community)\y' THEN
    v_assigned := 'fikadu';
  ELSE
    v_assigned := 'ermias';
  END IF;

  assigned_admin := v_assigned;
  cc_admins := v_cc;
  RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION private.prepare_service_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private, public
AS $$
DECLARE
  v_route record;
BEGIN
  SELECT * INTO v_route FROM private.compute_request_routing(NEW.service, NEW.message);
  NEW.assigned_admin := COALESCE(v_route.assigned_admin, 'ermias');
  NEW.cc_admins := COALESCE(v_route.cc_admins, '{}');
  NEW.status := 'New';
  NEW.read_by_admin := false;
  NEW.read_by_superadmin := false;
  NEW.created_at := COALESCE(NEW.created_at, now());
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.notify_on_service_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_preview text := left(regexp_replace(trim(NEW.message), '\s+', ' ', 'g'), 140);
  v_title text := left(NEW.service || ' — ' || NEW.name, 160);
  v_cc text;
  v_super text;
BEGIN
  INSERT INTO public.admin_notifications (request_id, recipient_admin, notification_role, notification_type, title, preview, is_read)
  VALUES (NEW.id, NEW.assigned_admin, 'assigned', 'new_request', v_title, v_preview, false);

  FOREACH v_cc IN ARRAY COALESCE(NEW.cc_admins, '{}')
  LOOP
    IF v_cc IS NOT NULL AND v_cc <> '' AND v_cc <> NEW.assigned_admin THEN
      INSERT INTO public.admin_notifications (request_id, recipient_admin, notification_role, notification_type, title, preview, is_read)
      VALUES (NEW.id, v_cc, 'cc', 'new_request', v_title, v_preview, false);
    END IF;
  END LOOP;

  FOR v_super IN
    SELECT admin_key FROM public.admin_directory WHERE admin_role = 'superadmin' AND is_active = true
  LOOP
    IF v_super <> NEW.assigned_admin THEN
      INSERT INTO public.admin_notifications (request_id, recipient_admin, notification_role, notification_type, title, preview, is_read)
      VALUES (NEW.id, v_super, 'superadmin_copy', 'new_request', v_title, v_preview, false);
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.protect_service_request_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private, public, auth
AS $$
BEGIN
  NEW.updated_at := now();
  IF auth.uid() IS NOT NULL AND NOT private.is_superadmin() THEN
    NEW.assigned_admin := OLD.assigned_admin;
    NEW.cc_admins := OLD.cc_admins;
    NEW.read_by_superadmin := OLD.read_by_superadmin;
    NEW.name := OLD.name;
    NEW.email := OLD.email;
    NEW.phone := OLD.phone;
    NEW.organization := OLD.organization;
    NEW.service := OLD.service;
    NEW.budget := OLD.budget;
    NEW.message := OLD.message;
    NEW.email_status := OLD.email_status;
  ELSIF NEW.assigned_admin IS DISTINCT FROM OLD.assigned_admin THEN
    NEW.read_by_admin := false;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.notify_on_request_reassign()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private, public
AS $$
DECLARE
  v_preview text := left(regexp_replace(trim(NEW.message), '\s+', ' ', 'g'), 140);
  v_title text := left(NEW.service || ' — ' || NEW.name, 160);
  v_cc text;
  v_actor text := COALESCE(private.current_admin_key(), 'system');
  v_super text;
BEGIN
  IF NEW.assigned_admin IS DISTINCT FROM OLD.assigned_admin THEN
    INSERT INTO public.admin_notifications (request_id, recipient_admin, notification_role, notification_type, title, preview, is_read, read_at, created_at)
    VALUES (NEW.id, NEW.assigned_admin, 'assigned', 'request_assigned', v_title, 'Assigned lead updated by ' || v_actor || ' • ' || v_preview, false, NULL, now());
  END IF;

  FOREACH v_cc IN ARRAY COALESCE(NEW.cc_admins, '{}')
  LOOP
    IF v_cc IS NOT NULL AND v_cc <> '' AND v_cc <> NEW.assigned_admin
       AND NOT (v_cc = ANY(COALESCE(OLD.cc_admins, '{}'))) THEN
      INSERT INTO public.admin_notifications (request_id, recipient_admin, notification_role, notification_type, title, preview, is_read, read_at, created_at)
      VALUES (NEW.id, v_cc, 'cc', 'request_assigned', v_title, 'Co-assigned by ' || v_actor || ' • ' || v_preview, false, NULL, now());
    END IF;
  END LOOP;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.admin_notifications (request_id, recipient_admin, notification_role, notification_type, title, preview, is_read, read_at, created_at)
    VALUES (
      NEW.id,
      NEW.assigned_admin,
      'assigned',
      'request_status_changed',
      left(NEW.name || ' (' || NEW.service || ')', 160),
      'Status changed from ' || OLD.status || ' to ' || NEW.status || ' by ' || v_actor,
      (v_actor = NEW.assigned_admin),
      CASE WHEN v_actor = NEW.assigned_admin THEN now() ELSE NULL END,
      now()
    );

    FOR v_super IN
      SELECT admin_key FROM public.admin_directory WHERE admin_role = 'superadmin' AND is_active = true
    LOOP
      IF v_super <> NEW.assigned_admin THEN
        INSERT INTO public.admin_notifications (request_id, recipient_admin, notification_role, notification_type, title, preview, is_read, read_at, created_at)
        VALUES (
          NEW.id,
          v_super,
          'superadmin_copy',
          'request_status_changed',
          left(NEW.name || ' (' || NEW.service || ')', 160),
          'Status changed from ' || OLD.status || ' to ' || NEW.status || ' by ' || v_actor,
          (v_actor = v_super),
          CASE WHEN v_actor = v_super THEN now() ELSE NULL END,
          now()
        );
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.notify_on_admin_task()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private, public
AS $$
DECLARE
  v_kind text;
  v_preview text;
  v_title text := left(NEW.title, 160);
  v_actor text := COALESCE(private.current_admin_key(), 'ermias');
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_kind := 'task_assigned';
    v_preview := left(COALESCE(NULLIF(regexp_replace(trim(NEW.description), '\s+', ' ', 'g'), ''), 'Priority: ' || NEW.priority || COALESCE(' • Due: ' || NEW.due_date::text, '')), 140);
    INSERT INTO public.admin_notifications (task_id, recipient_admin, notification_role, notification_type, title, preview, is_read, read_at, created_at)
    VALUES (NEW.id, NEW.assigned_to, 'assigned', v_kind, v_title, v_preview, false, NULL, now());
  ELSIF NEW.assigned_to IS DISTINCT FROM OLD.assigned_to THEN
    v_kind := 'task_reassigned';
    v_preview := left('Reassigned to ' || NEW.assigned_to || ' (Priority: ' || NEW.priority || ')', 140);
    INSERT INTO public.admin_notifications (task_id, recipient_admin, notification_role, notification_type, title, preview, is_read, read_at, created_at)
    VALUES (NEW.id, NEW.assigned_to, 'assigned', v_kind, v_title, v_preview, false, NULL, now());
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.admin_notifications (task_id, recipient_admin, notification_role, notification_type, title, preview, is_read, read_at, created_at)
    VALUES (
      NEW.id,
      CASE WHEN v_actor = NEW.assigned_to THEN NEW.assigned_by ELSE NEW.assigned_to END,
      'assigned',
      'task_status_changed',
      v_title,
      'Task status changed from ' || OLD.status || ' to ' || NEW.status || ' by ' || v_actor,
      false,
      NULL,
      now()
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION private.notify_on_admin_user_link()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private, public
AS $$
DECLARE
  v_super text;
  v_kind text;
  v_label text;
  v_email text;
  v_role text;
  v_title text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_kind := 'admin_linked';
    v_label := COALESCE(NULLIF(NEW.name, ''), NEW.email, 'Admin');
    v_email := COALESCE(NEW.email, '');
    v_role := COALESCE(NEW.admin_role, 'admin');
    v_title := left('Admin Account Linked: ' || v_label, 160);
  ELSE
    v_kind := 'admin_unlinked';
    v_label := COALESCE(NULLIF(OLD.name, ''), OLD.email, 'Admin');
    v_email := COALESCE(OLD.email, '');
    v_role := COALESCE(OLD.admin_role, 'admin');
    v_title := left('Admin Access Revoked: ' || v_label, 160);
  END IF;

  FOR v_super IN
    SELECT admin_key FROM public.admin_directory WHERE admin_role = 'superadmin' AND is_active = true
  LOOP
    INSERT INTO public.admin_notifications (recipient_admin, notification_role, notification_type, title, preview, is_read, read_at, created_at)
    VALUES (
      v_super,
      'superadmin_copy',
      v_kind,
      v_title,
      left(v_email || ' (' || v_role || ')', 140),
      true,
      now(),
      now()
    );
  END LOOP;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION private.compute_request_routing(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.prepare_service_request() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.notify_on_service_request() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.protect_service_request_update() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.notify_on_request_reassign() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.notify_on_admin_task() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.notify_on_admin_user_link() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_notify_admin_user_link ON public.admin_users;
CREATE TRIGGER trg_notify_admin_user_link
  AFTER INSERT OR DELETE ON public.admin_users
  FOR EACH ROW EXECUTE FUNCTION private.notify_on_admin_user_link();

DROP TRIGGER IF EXISTS trg_prepare_service_request ON public.service_requests;
CREATE TRIGGER trg_prepare_service_request
  BEFORE INSERT ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION private.prepare_service_request();

DROP TRIGGER IF EXISTS trg_notify_service_request ON public.service_requests;
CREATE TRIGGER trg_notify_service_request
  AFTER INSERT ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION private.notify_on_service_request();

DROP TRIGGER IF EXISTS trg_protect_service_request_update ON public.service_requests;
CREATE TRIGGER trg_protect_service_request_update
  BEFORE UPDATE ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION private.protect_service_request_update();

DROP TRIGGER IF EXISTS trg_notify_request_reassign ON public.service_requests;
CREATE TRIGGER trg_notify_request_reassign
  AFTER UPDATE OF assigned_admin, cc_admins, status ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION private.notify_on_request_reassign();

ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;

-- Public visitors can submit new service requests, never read other visitors' PII
DROP POLICY IF EXISTS "Public submit service_requests" ON public.service_requests;
CREATE POLICY "Public submit service_requests"
  ON public.service_requests FOR INSERT TO anon, authenticated
  WITH CHECK (
    char_length(trim(name)) BETWEEN 2 AND 120
    AND char_length(trim(email)) BETWEEN 5 AND 160
    AND char_length(trim(service)) BETWEEN 2 AND 140
    AND char_length(trim(message)) BETWEEN 10 AND 5000
  );

DROP POLICY IF EXISTS "Admins read scoped service_requests" ON public.service_requests;
CREATE POLICY "Admins read scoped service_requests"
  ON public.service_requests FOR SELECT TO authenticated
  USING (
    (select private.is_superadmin())
    OR (
      (select private.is_admin())
      AND (
        assigned_admin = (select private.current_admin_key())
        OR (select private.current_admin_key()) = ANY(cc_admins)
      )
    )
  );

DROP POLICY IF EXISTS "Superadmin updates all service_requests" ON public.service_requests;
CREATE POLICY "Superadmin updates all service_requests"
  ON public.service_requests FOR UPDATE TO authenticated
  USING ((select private.is_superadmin()))
  WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Assigned admin updates own service_requests" ON public.service_requests;
CREATE POLICY "Assigned admin updates own service_requests"
  ON public.service_requests FOR UPDATE TO authenticated
  USING (
    (select private.is_admin())
    AND (
      assigned_admin = (select private.current_admin_key())
      OR (select private.current_admin_key()) = ANY(cc_admins)
    )
  )
  WITH CHECK (
    (select private.is_admin())
    AND (
      assigned_admin = (select private.current_admin_key())
      OR (select private.current_admin_key()) = ANY(cc_admins)
    )
  );

DROP POLICY IF EXISTS "Superadmin deletes service_requests" ON public.service_requests;
CREATE POLICY "Superadmin deletes service_requests"
  ON public.service_requests FOR DELETE TO authenticated
  USING ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins read scoped admin_notifications" ON public.admin_notifications;
CREATE POLICY "Admins read scoped admin_notifications"
  ON public.admin_notifications FOR SELECT TO authenticated
  USING (
    (select private.is_superadmin())
    OR ((select private.is_admin()) AND recipient_admin = (select private.current_admin_key()))
  );

DROP POLICY IF EXISTS "Superadmin updates all admin_notifications" ON public.admin_notifications;
CREATE POLICY "Superadmin updates all admin_notifications"
  ON public.admin_notifications FOR UPDATE TO authenticated
  USING ((select private.is_superadmin()))
  WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Admin updates own admin_notifications" ON public.admin_notifications;
CREATE POLICY "Admin updates own admin_notifications"
  ON public.admin_notifications FOR UPDATE TO authenticated
  USING ((select private.is_admin()) AND recipient_admin = (select private.current_admin_key()))
  WITH CHECK ((select private.is_admin()) AND recipient_admin = (select private.current_admin_key()));

DROP POLICY IF EXISTS "Superadmin deletes admin_notifications" ON public.admin_notifications;
CREATE POLICY "Superadmin deletes admin_notifications"
  ON public.admin_notifications FOR DELETE TO authenticated
  USING ((select private.is_superadmin()));

-- Trigger & RLS setup for Admin Tasks
CREATE OR REPLACE FUNCTION private.protect_admin_task_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private, public, auth
AS $$
BEGIN
  NEW.updated_at := now();
  IF auth.uid() IS NOT NULL AND NOT private.is_superadmin() THEN
    NEW.title := OLD.title;
    NEW.description := OLD.description;
    NEW.assigned_to := OLD.assigned_to;
    NEW.assigned_by := OLD.assigned_by;
    NEW.related_request_id := OLD.related_request_id;
    NEW.priority := OLD.priority;
    NEW.due_date := OLD.due_date;
  ELSIF NEW.assigned_to IS DISTINCT FROM OLD.assigned_to THEN
    NEW.is_read := false;
    NEW.read_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.protect_admin_task_update() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_protect_admin_task_update ON public.admin_tasks;
CREATE TRIGGER trg_protect_admin_task_update
  BEFORE UPDATE ON public.admin_tasks
  FOR EACH ROW EXECUTE FUNCTION private.protect_admin_task_update();

DROP TRIGGER IF EXISTS trg_notify_admin_task ON public.admin_tasks;
CREATE TRIGGER trg_notify_admin_task
  AFTER INSERT OR UPDATE OF assigned_to, status ON public.admin_tasks
  FOR EACH ROW EXECUTE FUNCTION private.notify_on_admin_task();

ALTER TABLE public.admin_tasks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read scoped admin_tasks" ON public.admin_tasks;
CREATE POLICY "Admins read scoped admin_tasks"
  ON public.admin_tasks FOR SELECT TO authenticated
  USING (
    (select private.is_superadmin())
    OR ((select private.is_admin()) AND assigned_to = (select private.current_admin_key()))
  );

DROP POLICY IF EXISTS "Superadmin inserts admin_tasks" ON public.admin_tasks;
CREATE POLICY "Superadmin inserts admin_tasks"
  ON public.admin_tasks FOR INSERT TO authenticated
  WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Superadmin updates all admin_tasks" ON public.admin_tasks;
CREATE POLICY "Superadmin updates all admin_tasks"
  ON public.admin_tasks FOR UPDATE TO authenticated
  USING ((select private.is_superadmin()))
  WITH CHECK ((select private.is_superadmin()));

DROP POLICY IF EXISTS "Assigned admin updates own admin_tasks" ON public.admin_tasks;
CREATE POLICY "Assigned admin updates own admin_tasks"
  ON public.admin_tasks FOR UPDATE TO authenticated
  USING ((select private.is_admin()) AND assigned_to = (select private.current_admin_key()))
  WITH CHECK ((select private.is_admin()) AND assigned_to = (select private.current_admin_key()));

DROP POLICY IF EXISTS "Superadmin deletes admin_tasks" ON public.admin_tasks;
CREATE POLICY "Superadmin deletes admin_tasks"
  ON public.admin_tasks FOR DELETE TO authenticated
  USING ((select private.is_superadmin()));

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.service_requests;
EXCEPTION WHEN duplicate_object OR undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_notifications;
EXCEPTION WHEN duplicate_object OR undefined_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_tasks;
EXCEPTION WHEN duplicate_object OR undefined_object THEN NULL;
END $$;

-- Explicit Data API grants (RLS still enforces row-level authorization)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.projects, public.services, public.insights, public.team_members, public.site_settings, public.service_bundles, public.engagement_models, public.services_faq, public.site_content TO anon, authenticated;
GRANT INSERT ON public.service_requests TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.projects, public.services, public.insights, public.team_members, public.site_settings, public.service_bundles, public.engagement_models, public.services_faq, public.site_content TO authenticated;
GRANT SELECT, UPDATE, DELETE ON public.service_requests, public.admin_notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_tasks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.admin_users, public.admin_directory TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- 7. Media Storage Bucket (public read, admin-only upload/modify/delete, strict size & MIME limits)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('ezone-media', 'ezone-media', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public view ezone-media" ON storage.objects;
CREATE POLICY "Public view ezone-media"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'ezone-media');

DROP POLICY IF EXISTS "Admins upload ezone-media" ON storage.objects;
CREATE POLICY "Admins upload ezone-media"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'ezone-media' AND (select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins update ezone-media" ON storage.objects;
CREATE POLICY "Admins update ezone-media"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'ezone-media' AND (select private.is_superadmin()))
  WITH CHECK (bucket_id = 'ezone-media' AND (select private.is_superadmin()));

DROP POLICY IF EXISTS "Admins delete ezone-media" ON storage.objects;
CREATE POLICY "Admins delete ezone-media"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'ezone-media' AND (select private.is_superadmin()));

-- Drop legacy public helper only after all RLS policies reference private.is_admin()
DROP FUNCTION IF EXISTS public.is_admin();
