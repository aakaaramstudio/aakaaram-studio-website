# Aakaaram Studio — 3D Printing & Customized Products E-Commerce

Full-stack e-commerce platform for **Aakaaram Studio** (Ahmedabad, India), built with a static-buildable React + Vite + TypeScript + Tailwind CSS frontend and a PHP 8.2+ + MySQL/MariaDB REST API designed for Hostinger shared hosting.

## Project Structure
- `frontend/` — React + Vite + TypeScript + Tailwind CSS storefront, customizer, cart, checkout, customer account, order tracking, and Admin Dashboard
- `backend/public_html_api/` — PHP REST API controllers, auth/CSRF/rate-limiting middleware, SEO routes, and local dev router
- `backend/database/` — MySQL `schema.sql`, `seed.sql` (10 categories, 73 products), and `install.php`
- `backend/config_outside_public/` — Environment/secrets configuration template (`secrets.example.php`)
- `deploy/` — Hostinger build script (`build_hostinger_package.ps1`), `.htaccess` templates, and `HOSTINGER_DEPLOYMENT_GUIDE.md`
- `tests/api/` & `tests/e2e/` — PHP API integration suite and Playwright end-to-end suite

## Hostinger Deployment
See [deploy/HOSTINGER_DEPLOYMENT_GUIDE.md](deploy/HOSTINGER_DEPLOYMENT_GUIDE.md) and run `deploy/build_hostinger_package.ps1` to generate the uploadable Hostinger bundle.
