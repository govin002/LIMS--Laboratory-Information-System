# 🚀 Deploy Docs Site on Render (Free)

Render is a cloud platform with a **generous free tier** for static sites.  
No credit card required for the free tier.

---

## Option A: Deploy via Git (Recommended)

### 1. Push the `docs/` folder to GitHub/GitLab

```bash
# If you have a separate repo just for docs:
cd docs
git init
git add .
git commit -m "Initial docs site"
git remote add origin https://github.com/YOUR_USER/lims-docs.git
git push -u origin main
```

### 2. Create a Static Site on Render

1. Go to **[Render Dashboard](https://dashboard.render.com)** → **New +** → **Static Site**
2. Connect your Git provider and select the repo
3. Configure:

   | Setting | Value |
   |---------|-------|
   | **Name** | `lims-docs` (or any name) |
   | **Root Directory** | _(leave empty — the repo root IS docs/)_ |
   | **Build Command** | _(leave empty — no build needed)_ |
   | **Publish Directory** | `.` (the root) |

4. Click **Create Static Site**

### 3. Set Up Custom Domain

1. In Render dashboard → your static site → **Settings** → **Custom Domain**
2. Enter `docs.yourlab.com`
3. Render will give you a DNS target (e.g., `lims-docs.onrender.com`)
4. Go to your domain registrar and add a **CNAME** record:

   ```
   docs → lims-docs.onrender.com
   ```

5. Wait for DNS propagation (5-30 minutes)

### 4. Auto-Deploy

Any push to the repo automatically deploys to `docs.yourlab.com`.

---

## Option B: Drag & Drop (No Git)

1. Go to **[Render Dashboard](https://dashboard.render.com)** → **New +** → **Static Site**
2. Click **"Upload Folder"**
3. Drag the `docs/` folder onto the upload area
4. Click **Create Static Site**
5. Set up custom domain same as Option A step 3.

---

## Option C: Deploy via CLI (Advanced)

```bash
# Install Render CLI
curl -fsSL https://render.com/install.sh | sh

# Deploy
render deploy --static-site --publish-dir . --name lims-docs
```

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
| CNAME | CNAME | `docs` | `lims-docs.onrender.com` |

Takes 5-30 minutes to propagate. The site will also work at `lims-docs.onrender.com` immediately.
