# EZON Admin Portal & Supabase Setup Guide

The admin login area is accessible directly at **`/#admin`** (not linked in public navigation or the footer).

## 1. Create a Supabase Project
1. Create a project at https://supabase.com/dashboard.
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. Optionally run `supabase/seed.sql` to populate the database with EZON's current projects, services, insights, team members, and contact details.

## 2. Create Your First Admin Account
Admin access is strictly enforced in PostgreSQL Row-Level Security (`public.admin_users`). Simply registering a user in Supabase Auth does **not** grant admin access unless their `user_id` is explicitly added to `public.admin_users`.

1. In Supabase Dashboard, go to **Authentication → Users → Add user → Create new user** (enter the admin email and a strong password, 12+ characters recommended).
2. Copy the new user's **UUID**.
3. Run this in **SQL Editor**:

```sql
INSERT INTO public.admin_users (user_id, email)
VALUES ('PASTE-USER-UUID-HERE', 'admin@example.com');
```

## 3. Configure Frontend Environment Variables
1. Copy `.env.example` to `.env` in the project root:
   ```env
   VITE_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR-SUPABASE-ANON-KEY
   ```
   *(Never add `service_role` keys to frontend `.env` files.)*
2. Start or rebuild the site (`npm run dev` or `npm run build`).

## 4. Using `#admin`
1. Navigate to `http://localhost:5173/#admin` (or `https://yourdomain.com/#admin`).
2. Sign in with your Supabase Auth admin email and password.
3. Manage:
   - **Projects**: Add real client projects, upload/link cover photos, set display order, and toggle **Feature on Home** (`is_featured`) to publish directly to Home Featured Projects and Our Work.
   - **Services**: Add, edit, or reorder service cards, images, benefits, offerings, and quote inquiry templates.
   - **Insights**: Add, edit, or delete articles.
   - **Team & Contact**: Manage team member profiles/photos and company contact details (email, phone, location, hours, Telegram, TikTok).
