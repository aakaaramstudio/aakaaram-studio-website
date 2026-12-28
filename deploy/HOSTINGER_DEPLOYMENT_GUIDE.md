# Aakaaram Studio — Hostinger Shared Hosting Deployment Guide

This guide walks you through deploying the complete **Aakaaram Studio** e-commerce platform (React + Vite static frontend + PHP 8.2+ REST API + MySQL/MariaDB database) onto **Hostinger Web Hosting**.

---

## 1. Prerequisites in Hostinger hPanel
1. **PHP Version**: Set PHP to **8.2** or **8.3** in **hPanel → Advanced → PHP Configuration**.
2. **MySQL Database**: Go to **hPanel → Databases → Management** and create:
   - Database Name (e.g., `u123456789_aakaaram`)
   - Database Username & Strong Password
3. **SSL Certificate**: Ensure HTTPS is active in **hPanel → Security → SSL**.

---

## 2. Build the Production Bundle Locally
From `c:\Users\bhoot\site\deploy\`, run:
```powershell
powershell -ExecutionPolicy Bypass -File .\build_hostinger_package.ps1
```
This builds `frontend/dist/` and assembles a clean deployment folder at `c:\Users\bhoot\site\dist_hostinger\`:
- `dist_hostinger/aakaaram_config/secrets.php` (place **outside** `public_html`)
- `dist_hostinger/public_html/` (upload **contents** into Hostinger's `public_html/`)

---

## 3. Configure Secrets Outside `public_html`
1. Using Hostinger **File Manager** or **FTP/SFTP**, navigate to your account root (`/home/u123456789/`), one level **above** `public_html`.
2. Create folder `aakaaram_config/` and upload `secrets.php` inside it.
3. Edit `/home/u123456789/aakaaram_config/secrets.php`:
   - Set `'app_env' => 'production'`
   - Set `'app_url' => 'https://yourdomain.in'`
   - Generate a random 64-char `'app_secret'`
   - Fill in your Hostinger MySQL `host` (`127.0.0.1` or `localhost`), `name`, `user`, `pass`
   - Keep `'uploads_dir' => '/home/u123456789/aakaaram_uploads'` (outside `public_html` so user uploads are never directly script-executable)
   - Set `'install_token'` to a temporary random string if running web installation
   - *(Optional for future)* Add your Razorpay `key_id` and `key_secret`

---

## 4. Upload Public Files & Import Database
1. Upload everything inside `dist_hostinger/public_html/` into Hostinger's `public_html/`:
   - `index.html`, `assets/`, `robots.txt`
   - `.htaccess` (copied from `deploy/root.htaccess` — uncomment the two `Force HTTPS` lines once SSL is verified)
   - `api/` (your PHP 8.2+ REST API + `api/.htaccess`)
2. Import the database using **one** of these methods:
   - **Option A (phpMyAdmin — Recommended)**:
     1. Open **hPanel → Databases → phpMyAdmin** for your database.
     2. Import `backend/database/schema.sql`.
     3. Import `backend/database/seed.sql` (adds the 10 categories, 10 sample products flagged `is_sample=1`, coupons, banners, and studio settings).
     4. Create your Admin user via SQL (generate a bcrypt hash or run `install.php` in Option B).
   - **Option B (One-Time Installer)**:
     1. Temporarily upload `backend/database/` or run `php install.php` over Hostinger SSH.
     2. Delete `install.php` after `.installed.lock` is created.

---

## 5. First Admin Login & Cleanup Checklist
1. Visit `https://yourdomain.in/admin`.
2. Sign in with your seeded Admin account (`admin@aakaaramstudio.in` / `AakaaramAdmin@2026!`) and **immediately change your password** or create your personal admin credentials.
3. In **Admin → Settings**:
   - Review **Shipping** (flat rate, free shipping threshold) and **Tax / GST** rules.
   - Review **Payment Settings**: Cash on Delivery and Direct Studio Order Confirmation are active by default; enable **Manual UPI** (enter your UPI ID) or **Razorpay** whenever you are ready.
   - Add your **Google Analytics Measurement ID** (`G-...`) if desired.
4. In **Admin → Products**:
   - Edit or replace the 10 sample products (or click **Delete All Sample Products** when your real photography and catalog are ready).
5. Verify `/sitemap.xml`, `/robots.txt`, `/custom-request`, `/track-order`, and a test checkout end-to-end.
