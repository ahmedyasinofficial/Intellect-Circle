# Intellect Circle - Supabase Deployment & Migration Guide

Follow these steps to deploy the relational database and connect it to your Intellect Circle production deployment on Vercel.

---

## Step 1: Initialize Database Tables & RLS Policies

1. Go to your [Supabase Dashboard](https://supabase.com/dashboard).
2. Open your project and select **SQL Editor** from the left navigation panel.
3. Click **New Query** to open a fresh editor workspace.
4. Copy the entire contents of the [supabase_schema.sql](file:///Users/ahmadyasin/Downloads/Intellect%20Circle%20Website/supabase_schema.sql) file and paste it into the editor.
5. Click **Run** (or press `Cmd + Enter` / `Ctrl + Enter`).
6. Verify that all tables show a status of "Success" and the default seeds are created.

---

## Step 2: Enable Email/Password Auth Provider

1. On your Supabase Project Dashboard, go to **Authentication** (User icon on the left).
2. Go to **Providers** under the settings section.
3. Locate the **Email** provider.
4. Ensure **Enable Email Provider** is toggled **ON**.
5. Ensure **Confirm Email** is toggled **OFF** (unless you want admins to verify their emails before login, which is optional).
6. Click **Save**.

---

## Step 3: Create your Admin User

1. In the **Authentication** section, click **Users** -> **Add User** -> **Create User**.
2. Input the admin's email and password.
3. Click **Create User**.
4. Take note of the **User UID (UUID)** created for this user.
5. Go to the **Table Editor** on the left panel, select the `admin_users` table.
6. Insert a row matching the user's UUID:
   - `id`: The User UUID from step 4.
   - `email`: The admin's email.
   - `role`: Select `super_admin` or `admin`.
7. Click **Save Row**.

---

## Step 4: Configure Storage Buckets

The schema file will automatically register policies for a bucket named `media`. If the bucket was not auto-provisioned:
1. In the Supabase dashboard, go to **Storage** (Box icon on the left).
2. Click **New Bucket**.
3. Name it exactly `media`.
4. Toggle **Public Bucket** to **ON** (allows public read downloads).
5. Click **Create Bucket**.

---

## Step 5: Configure Vercel Environment Variables

In your Vercel Project Dashboard, go to **Settings** -> **Environment Variables** and add the following keys:

| Key | Value Source / Description |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project API URL (e.g. `https://xxxxxx.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase project public anon key |
| `SUPABASE_URL` | Same as `VITE_SUPABASE_URL` (for backend serverless API functions) |
| `SUPABASE_SERVICE_ROLE_KEY` | Your Supabase **service_role** API key (extremely secure, keep private) |

---

## Step 6: Deploy to Production

Deploy the updated branch to Vercel. Vercel will automatically compile the frontend and provision the serverless endpoints under `api/` to securely write, upload, and read from Supabase.

## Apply the security, analytics, and media upgrade

For an existing deployment, use [the upgrade SQL](supabase/migrations/202612060001_secure_site_and_analytics.sql) on the Supabase project linked to Vercel. Test it in staging first. Coordinate the SQL and application release because the migration closes direct client access to tables now served by the API. It preserves existing database records and removes the obsolete plaintext restricted-account password field. Use `supabase_schema.sql` for a new project.

- Check that each full administrator has a Supabase Auth account and a matching `admin_users` row with role `admin` or `super_admin`. Keep `SUPABASE_SERVICE_ROLE_KEY` server-side and configure both `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for the browser. Exercise administrator sign-in against staging before switching traffic.
- In Access Control, open each previous restricted account and set a new password to provision it through Supabase Auth. If that email already has a verified Auth account, link the existing identity by its verified UUID in `restricted_users.auth_user_id` and reset its password through Supabase Auth. Retire the old development credentials and rotate any reused passwords. Review production access logs separately for prior public-data exposure.
- Review Storage Settings and the limits of the `media` and `media-files` buckets. The browser uploads directly to Supabase, and transfers over 6 MiB use resumable uploads. Supabase's actual global and bucket limits determine the permitted size below the 50 GB transfer ceiling. Raster images can be inserted into public content. Other formats stay in the private media library as downloads.
- Browse a public page after deployment, then confirm that both analytics totals load in the admin dashboard. Verify one valid certificate through its public URL and test a media upload and authenticated download. Check an existing historical certificate in Supabase before deployment if it was previously stored only in the local JSON or public PDF folder.
- The Vercel build regenerates the public sitemap and social metadata using the CMS settings available at build time. Browser metadata reflects CMS edits immediately after refresh. A new deployment refreshes the static metadata and sitemap for crawlers.

### Featured Session poster

Apply [the poster migration](supabase/migrations/202612060002_featured_poster.sql) before deploying the poster editor. In Admin, open **Sessions → Featured Poster**. Publishing an image shows it in the homepage’s Featured Session section. Removing the image returns the section to the normal session schedule.

Certificate PDFs read their template from the application's public assets and may use PNG or JPEG signatures from public uploads or the Supabase media bucket. If existing signatures use another trusted HTTPS asset host, add its exact origin to the comma-separated `CERTIFICATE_ASSET_ORIGINS` server setting before deployment.


### Reading Circle

Apply [the Reading Circle migration](supabase/migrations/202612060003_reading_circle.sql) before deploying the Reading Circle editor. In Admin, open **Reading Circle** to edit the WhatsApp invitation, featured book, session write-up, questions, gallery, and search preview. The public page updates after saving. Vercel rebuilds the crawler-facing HTML and static social metadata on deployment.
