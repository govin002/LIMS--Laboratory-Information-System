# 🚀 Deploy Docs Site on Vercel (Free)

Vercel offers **free static site hosting** with instant deploy from Git.  
No credit card required.

---

## Option A: Deploy via Git (Recommended)

### 1. Push the `docs/` folder to GitHub

```bash
cd docs
git init
git add .
git commit -m "Initial docs site"
git remote add origin https://github.com/YOUR_USER/lims-docs.git
git push -u origin main
```

### 2. Import to Vercel

1. Go to **[Vercel Dashboard](https://vercel.com/new)**
2. Import your Git repository
3. Configure:

   | Setting | Value |
   |---------|-------|
   | **Framework Preset** | `Other` |
   | **Root Directory** | `./` (the repo root) |
   | **Build Command** | _(leave empty — no build needed)_ |
   | **Output Directory** | `./` |

4. Click **Deploy** → done in ~30 seconds

### 3. Set Up Custom Domain

1. In Vercel dashboard → your project → **Domains**
2. Enter `docs.yourlab.com`
3. Vercel will show you the DNS config:
   - Add a **CNAME** record: `docs` → `cname.vercel-dns.com`
4. Click **Add** → Vercel provisions SSL automatically ✅

---

## Option B: Vercel CLI (One Command)

```bash
# Install Vercel CLI
npm install -g vercel

# Deploy from the docs/ folder
cd docs
vercel --prod

# You'll be prompted to:
# 1. Log in (or sign up)
# 2. Link to existing project or create new
```

---

## Option C: Vercel Drag & Drop

1. Go to **[vercel.com/new](https://vercel.com/new)**
2. Drag the `docs/` folder onto the upload area
3. Vercel deploys instantly
4. Configure custom domain in the project settings

---

## Configure the URL in LIMS Settings

Once deployed, set the URL in the LIMS app:

1. Go to **Settings → Branding → Help & Documentation**
2. Toggle **"Show Help & Docs link in sidebar"** ON
3. Enter your live URL: `https://docs.yourlab.com`
4. Click **Save**

The sidebar will now show a **Help & Docs** button linking to your deployed docs site.

---

## DNS Quick Reference

| Record | Type | Name | Value |
|--------|------|------|-------|
| CNAME | CNAME | `docs` | `cname.vercel-dns.com` |

SSL is automatic on Vercel — no certificate management needed.
