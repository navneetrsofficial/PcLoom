# PcLoom — Braintree Sandbox (PayPal) & PostgreSQL Setup Guide

> **Portfolio Notice:** PcLoom is configured exclusively for **Braintree Sandbox (by PayPal)**. PcLoom currently **does not** process real money, sell physical hardware inventory, connect to suppliers, or arrange shipping.

---

## 1. Creating a Free Braintree Sandbox Account (No PAN / No KYC)

1. Open [https://apply.braintreegateway.com/signup/sandbox](https://apply.braintreegateway.com/signup/sandbox).
2. Enter your **name, email address, country, and a project/business name** (no PAN card, Aadhaar, credit card, bank account, or KYC verification is required for Sandbox).
3. Verify your email and sign in to `https://sandbox.braintreegateway.com/`.
4. Click the **Settings (gear icon) → API Keys** in the Sandbox Control Panel to copy:
   - **Merchant ID** (`BRAINTREE_MERCHANT_ID`)
   - **Public Key** (`BRAINTREE_PUBLIC_KEY`)
   - **Private Key** (`BRAINTREE_PRIVATE_KEY` — backend-only, never expose to React/frontend)

---

## 2. Backend & Local Environment Setup

1. Install Python dependencies (from repo root):
   ```powershell
   .\backend\venv\Scripts\pip.exe install -r backend\requirements.txt
   ```
2. Copy `backend/.env.example` to `backend/.env` and set your Sandbox keys:
   ```env
   BRAINTREE_ENV=sandbox
   BRAINTREE_MERCHANT_ID=your_sandbox_merchant_id
   BRAINTREE_PUBLIC_KEY=your_sandbox_public_key
   BRAINTREE_PRIVATE_KEY=your_sandbox_private_key
   BRAINTREE_MERCHANT_ACCOUNT_ID=
   BRAINTREE_CHARGE_CURRENCY=USD
   ```
   - Leave `BRAINTREE_MERCHANT_ACCOUNT_ID` blank and `BRAINTREE_CHARGE_CURRENCY=USD` to use your Braintree Sandbox account's default USD merchant account automatically.
   - `BRAINTREE_ENV` must remain `sandbox`; any non-sandbox value is blocked by `braintree_client.py`.

---

## 3. PostgreSQL Deployment Configuration (Neon + Render + Vercel)

PcLoom uses SQLite (`backend/db.sqlite3`) locally if `DATABASE_URL` and `DB_ENGINE` are unset, and **PostgreSQL** (`psycopg2-binary`) in deployment whenever `DATABASE_URL` or `DB_ENGINE=postgresql` is provided.

- **Neon PostgreSQL (Database):** Copy your `postgresql://...` connection string (`DATABASE_URL`).
- **Render Web Service (Backend):** Leave Root Directory blank (repo root), set:
  - **Build Command:**
    ```bash
    pip install -r backend/requirements.txt && python backend/manage.py migrate --noinput && python backend/manage.py seed_catalog && python backend/manage.py collectstatic --noinput
    ```
  - **Start Command:**
    ```bash
    gunicorn --chdir backend config.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 60
    ```
  - Set `DATABASE_URL`, `SECRET_KEY`, `DEBUG=False`, `FRONTEND_URL`, `USD_TO_INR_RATE=85`, and your `BRAINTREE_*` env vars.
- **Vercel (Frontend):** Root Directory `frontend`, Build Command `npm run build`, Output Directory `dist`, env var `VITE_API_BASE_URL=https://<your-render-backend>.onrender.com/api`.
- Verify PostgreSQL connectivity after deploy at `GET https://<your-render-backend>.onrender.com/api/health/`.

---

## 4. Running Locally

```powershell
# Apply migrations & seed catalog
.\backend\venv\Scripts\python.exe backend\manage.py migrate
.\backend\venv\Scripts\python.exe backend\manage.py seed_catalog

# Terminal 1: Django API (port 8000)
.\backend\venv\Scripts\python.exe backend\manage.py runserver 127.0.0.1:8000

# Terminal 2: React + Vite (port 5173)
npm --prefix frontend run dev
```

---

## 5. Braintree Sandbox Test Cards

On the Checkout page (`DEMO — BRAINTREE SANDBOX (PAYPAL)`):
- **Successful transaction:** Visa `4111 1111 1111 1111`, Expiry `12/28`, CVV `123`
- **Declined transaction:** Card `4000 0000 0000 0002`, Expiry `12/28`, CVV `123` *(marks order `FAILED` and allows retrying on the same order)*
- **Cancelled order:** Click **Cancel Pending Order** if retrying or cancelling a pending order.

---

## 6. Webhooks (Optional)

In Braintree Sandbox Control Panel → **Settings → Webhooks → Create New Webhook**:
- Destination URL: `https://<your-backend-domain>/api/orders/webhook/`
- Events: `Transaction Settled`, `Transaction Settlement Declined`, `Transaction Disbursed`, `Check`.
- Verified via `gateway.webhook_notification.parse(bt_signature, bt_payload)` inside `transaction.atomic()` + `select_for_update()`.
