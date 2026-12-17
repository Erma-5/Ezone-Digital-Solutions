-- EZON Digital Solutions – Supabase PostgreSQL Schema & Row-Level Security
-- Run this script once in your Supabase SQL Editor before running supabase/seed.sql.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Keep privileged RLS helpers out of the Data API-exposed public schema
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- 1. Authorized Admins Table (managed exclusively via Supabase Dashboard / SQL Editor)
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view own admin record" ON public.admin_users;
CREATE POLICY "Admins can view own admin record"
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- Security-definer helper ensuring RLS checks never depend on client-mutable user metadata
CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;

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
  ON public.projects FOR INSERT TO authenticated WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins update projects" ON public.projects;
CREATE POLICY "Admins update projects"
  ON public.projects FOR UPDATE TO authenticated USING ((select private.is_admin())) WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins delete projects" ON public.projects;
CREATE POLICY "Admins delete projects"
  ON public.projects FOR DELETE TO authenticated USING ((select private.is_admin()));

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
  ON public.services FOR INSERT TO authenticated WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins update services" ON public.services;
CREATE POLICY "Admins update services"
  ON public.services FOR UPDATE TO authenticated USING ((select private.is_admin())) WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins delete services" ON public.services;
CREATE POLICY "Admins delete services"
  ON public.services FOR DELETE TO authenticated USING ((select private.is_admin()));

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
  ON public.insights FOR INSERT TO authenticated WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins update insights" ON public.insights;
CREATE POLICY "Admins update insights"
  ON public.insights FOR UPDATE TO authenticated USING ((select private.is_admin())) WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins delete insights" ON public.insights;
CREATE POLICY "Admins delete insights"
  ON public.insights FOR DELETE TO authenticated USING ((select private.is_admin()));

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
  ON public.team_members FOR INSERT TO authenticated WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins update team_members" ON public.team_members;
CREATE POLICY "Admins update team_members"
  ON public.team_members FOR UPDATE TO authenticated USING ((select private.is_admin())) WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins delete team_members" ON public.team_members;
CREATE POLICY "Admins delete team_members"
  ON public.team_members FOR DELETE TO authenticated USING ((select private.is_admin()));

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
  ON public.site_settings FOR INSERT TO authenticated WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins update site_settings" ON public.site_settings;
CREATE POLICY "Admins update site_settings"
  ON public.site_settings FOR UPDATE TO authenticated USING ((select private.is_admin())) WITH CHECK ((select private.is_admin()));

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
  ON public.service_bundles FOR INSERT TO authenticated WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins update service_bundles" ON public.service_bundles;
CREATE POLICY "Admins update service_bundles"
  ON public.service_bundles FOR UPDATE TO authenticated USING ((select private.is_admin())) WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins delete service_bundles" ON public.service_bundles;
CREATE POLICY "Admins delete service_bundles"
  ON public.service_bundles FOR DELETE TO authenticated USING ((select private.is_admin()));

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
  ON public.engagement_models FOR INSERT TO authenticated WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins update engagement_models" ON public.engagement_models;
CREATE POLICY "Admins update engagement_models"
  ON public.engagement_models FOR UPDATE TO authenticated USING ((select private.is_admin())) WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins delete engagement_models" ON public.engagement_models;
CREATE POLICY "Admins delete engagement_models"
  ON public.engagement_models FOR DELETE TO authenticated USING ((select private.is_admin()));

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
  ON public.services_faq FOR INSERT TO authenticated WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins update services_faq" ON public.services_faq;
CREATE POLICY "Admins update services_faq"
  ON public.services_faq FOR UPDATE TO authenticated USING ((select private.is_admin())) WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins delete services_faq" ON public.services_faq;
CREATE POLICY "Admins delete services_faq"
  ON public.services_faq FOR DELETE TO authenticated USING ((select private.is_admin()));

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
  ON public.site_content FOR INSERT TO authenticated WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins update site_content" ON public.site_content;
CREATE POLICY "Admins update site_content"
  ON public.site_content FOR UPDATE TO authenticated USING ((select private.is_admin())) WITH CHECK ((select private.is_admin()));

DROP POLICY IF EXISTS "Admins delete site_content" ON public.site_content;
CREATE POLICY "Admins delete site_content"
  ON public.site_content FOR DELETE TO authenticated USING ((select private.is_admin()));

-- Explicit Data API grants (RLS still enforces row-level authorization)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.projects, public.services, public.insights, public.team_members, public.site_settings, public.service_bundles, public.engagement_models, public.services_faq, public.site_content TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.projects, public.services, public.insights, public.team_members, public.site_settings, public.service_bundles, public.engagement_models, public.services_faq, public.site_content TO authenticated;
GRANT SELECT ON public.admin_users TO authenticated;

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
  WITH CHECK (bucket_id = 'ezone-media' AND (select private.is_admin()));

DROP POLICY IF EXISTS "Admins update ezone-media" ON storage.objects;
CREATE POLICY "Admins update ezone-media"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'ezone-media' AND (select private.is_admin()))
  WITH CHECK (bucket_id = 'ezone-media' AND (select private.is_admin()));

DROP POLICY IF EXISTS "Admins delete ezone-media" ON storage.objects;
CREATE POLICY "Admins delete ezone-media"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'ezone-media' AND (select private.is_admin()));

-- Drop legacy public helper only after all RLS policies reference private.is_admin()
DROP FUNCTION IF EXISTS public.is_admin();
