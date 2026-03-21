# Setup Guide - CCA Tenis Damas

This guide will walk you through setting up the app with Supabase and deploying to Vercel.

## Step 1: Set Up Supabase

1. **Create a Supabase account:**
   - Go to [supabase.com](https://supabase.com)
   - Sign up for a free account

2. **Create a new project:**
   - Click "New Project"
   - Choose an organization (or create one)
   - Enter project name: "cca-tenis-damas" (or any name you prefer)
   - Enter a database password (save this securely!)
   - Choose a region closest to you
   - Click "Create new project"
   - Wait 2-3 minutes for the project to be created

3. **Get your API credentials:**
   - In your project dashboard, go to **Settings** → **API**
   - Copy the following:
     - **Project URL** (looks like: `https://xxxxx.supabase.co`)
     - **anon public** key (long string starting with `eyJ...`)

4. **Create the database tables:**
   - In your project dashboard, go to **SQL Editor**
   - Click "New Query"
   - Copy the entire contents of `supabase/schema.sql` from this project
   - Paste it into the SQL Editor
   - Click "Run" (or press Ctrl/Cmd + Enter)
   - You should see "Success. No rows returned"
   - Verify tables were created:
     - Go to **Table Editor** in the sidebar
     - You should see three tables: `players`, `matches`, and `pair_history`

## Step 2: Configure Local Development

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up environment variables:**
   - Create a file named `.env.local` in the project root
   - Add your Supabase credentials:
     ```
     VITE_SUPABASE_URL=https://xxxxx.supabase.co
     VITE_SUPABASE_ANON_KEY=eyJ...
     ```
   - Replace with your actual values from Step 1

3. **Run the development server:**
   ```bash
   npm run dev
   ```

4. **Test the app:**
   - Open `http://localhost:5173`
   - Try adding a player - it should save to Supabase

## Step 3: Deploy to Vercel

1. **Push code to GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/senimarca/cca-tenis-damas.git
   git push -u origin main
   ```
   (Replace with your GitHub repository URL)

2. **Deploy to Vercel:**
   - Go to [vercel.com](https://vercel.com)
   - Sign in with GitHub
   - Click "Add New..." → "Project"
   - Import your GitHub repository
   - Vercel will auto-detect Vite settings

3. **Add environment variables in Vercel:**
   - In your Vercel project, go to **Settings** → **Environment Variables**
   - Add two variables:
     - **Name:** `VITE_SUPABASE_URL`
       **Value:** Your Supabase project URL
     - **Name:** `VITE_SUPABASE_ANON_KEY`
       **Value:** Your Supabase anon key
   - Make sure to select all environments (Production, Preview, Development)
   - Click "Save"

4. **Deploy:**
   - Go to **Deployments** tab
   - Click "Redeploy" on the latest deployment (to pick up env variables)
   - Or push a new commit to trigger a new deployment

5. **Your app is live!**
   - Visit your deployment URL (e.g., `cca-tenis-damas.vercel.app`)
   - The app should work exactly like local development

## Troubleshooting

### App shows "Loading..." forever
- Check browser console for errors
- Verify your Supabase credentials are correct
- Make sure you ran the SQL schema to create tables

### Data not saving
- Check that tables exist in Supabase Table Editor
- Verify Row Level Security policies are set (they should allow all operations)
- Check browser console for Supabase errors

### LocalStorage fallback
- If Supabase isn't configured, the app automatically falls back to localStorage
- This means data is stored only in the browser (device-specific)
- To use cloud storage, complete the Supabase setup

## Next Steps

- Customize the app for your needs
- Add authentication if you want to restrict access
- Set up a custom domain in Vercel (optional)
- Monitor usage in Supabase dashboard

## Support

If you encounter issues:
1. Check the browser console for errors
2. Check Supabase logs in the dashboard
3. Verify all environment variables are set correctly

