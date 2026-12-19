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

## 4. Using `#/admin` (or `#admin`)
1. Navigate to `http://localhost:5173/#/admin` (or `https://yourdomain.com/#/admin`).
2. Sign in with your Supabase Auth admin email and password.
3. Manage:
   - **Requests & Notifications**: Real-time routed client inquiries with unread counters, read tracking, status workflow (`New`, `In Review`, `Contacted`, `Closed`), reply buttons, and Superadmin manual reassignment & admin roster management.
   - **Projects**: Add real client projects, upload/link cover photos, set display order, and toggle **Feature on Home** (`is_featured`) to publish directly to Home Featured Projects and Our Work.
   - **Services**: Add, edit, or reorder service cards, images, benefits, offerings, bundles, engagement models, and FAQs.
   - **Insights**: Add, edit, or delete articles.
   - **Team, Page Sections & Contact**: Manage team member profiles, Home/About/Process CMS sections, and company contact details.

## 5. Multi-Admin Access & Automated Email Notifications (Optional)
1. **Adding Abdurahman, Abel, or Fikadu as Login Admins**:
   - Create their accounts under **Authentication → Users** in the Supabase Dashboard.
   - Sign in as Superadmin (`ermiasgesgis@gmail.com`), open **Requests & Notifications → Manage Admins & Routing**, click **Link Auth UUID** on their profile card, and paste their User UUID. (Normal admins only see requests and notifications routed to them; Superadmin sees everything.)
2. **Automated Email Alerts via Supabase Edge Function (`supabase/functions/notify-request`)**:
   - Deploy `notify-request` to your Supabase project (`supabase functions deploy notify-request --no-verify-jwt`) and configure Edge Function secrets `RESEND_API_KEY` and `EZON_FROM_EMAIL`.
   - If the Edge Function is not deployed yet, client requests still save to PostgreSQL and trigger live notifications in `#/admin` immediately, with a `mailto:` draft fallback.
