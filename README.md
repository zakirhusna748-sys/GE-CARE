# GE CARE Certificate Automation

A standalone, single-workspace application for privately uploading customer invoice photos/PDFs, extracting fields with local OCR, reviewing and approving each customer record, and generating individual two-page PDFs from the supplied GE CARE certificate template.

This application does not connect to GE Inventory or any other existing database. It does not send documents or certificates to an AI/OCR API, and it never emails certificates.

## What is included

- React, Vite, TypeScript and Tailwind responsive dashboard.
- FastAPI/Pydantic backend with SQLAlchemy models and SQLite by default.
- Password-hashed administrator account and signed bearer-token login.
- Authenticated routes for source documents and certificates; files are not placed in the public frontend.
- Batch upload of up to 50 JPG/JPEG/PNG/PDF documents (20 MB each, 250 MB total) with file-content and image-dimension checks.
- OpenCV deskew/contrast preprocessing and local Tesseract OCR extraction.
- Selectable English and Arabic certificate templates, with the selection saved per uploaded document.
- Editable verification, manual approval, retry, PDF preview/download and ZIP export.
- Original two-page `GE CARE ENGLISH.pdf` and `GE CARE ARABIC.pdf` templates stored at `backend/storage/templates/`. Certificate generation overlays only the six customer fields on page one; each template's original second page is retained.
- Bundled local Arabic Tesseract model and Arabic PDF text shaping; no paid OCR API is required.
- Processing history and SQLAlchemy models portable to PostgreSQL.

## Requirements

- Windows 10/11 (or a compatible OS)
- Python 3.10 or 3.11
- Node.js 18 or newer and npm
- Tesseract OCR 5 with the English language data installed; Arabic recognition data is bundled with the backend
- Internet access for the initial package install and PaddleOCR model download. OCR inference after the models are cached runs locally and uses no paid API.

The current development machine did not have Python or Node.js available when this project was assembled; install the runtimes above before following the run steps.

## Run locally on Windows

### 1. Configure and start the backend

Open PowerShell in `backend`:

```powershell
py -3.10 -m venv .venv
.\.venv\Scripts\Activate.ps1
Copy-Item .env.example .env
```

Edit `backend/.env` before first startup. Replace `GECARE_SECRET_KEY` with a unique random value of at least 32 characters and `GECARE_ADMIN_PASSWORD` with a strong password. Keep this file private. The initial administrator is created from these settings; there is no public registration route.

```powershell
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python init_db.py
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Install Tesseract OCR for Windows and ensure `tesseract.exe` is on `PATH`. The backend also checks the standard Windows installation folders and supports an explicit `GECARE_TESSERACT_CMD` setting. OCR runs locally and does not download recognition models at runtime.

Windows installation with winget:

```powershell
winget install --id UB-Mannheim.TesseractOCR --exact
```

### 2. Start the frontend

In another PowerShell window:

```powershell
Set-Location frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. Sign in with the administrator username/password configured in `backend/.env`.

## Deploy on a VPS with Docker

This deployment exposes the app over HTTPS while keeping sign-in required. It runs the frontend, API, and PostgreSQL on a private Docker network; Caddy is the only service exposed to the internet and obtains TLS certificates automatically.

1. Point a DNS `A` record for your domain to the VPS public IPv4 address. Allow inbound TCP ports 80 and 443 (and optionally UDP 443) in the VPS firewall. Install Docker Engine and the Docker Compose plugin.
2. Copy the project to the VPS and create its deployment environment file:

   ```sh
   cp .env.example .env
   ```

   Edit `.env`: set `SITE_DOMAIN` to the real DNS name, then replace the database password, API signing secret, and administrator password with unique strong values. A random hex value is suitable for `POSTGRES_PASSWORD`; generate the signing secret with `openssl rand -hex 32`. Keep `.env` private and do not commit it. The administrator is created only when the database is empty; changing its environment password later does not change an existing account's password.

   If the frontend is hosted separately on Vercel, add `GECARE_CORS_ORIGINS=https://your-domain,https://gecare-wheat.vercel.app` to `.env`, replacing `your-domain` with the VPS domain. Use the exact frontend origin (scheme and hostname, no trailing slash). The default, when this variable is omitted, allows the VPS domain only.
3. From the project directory, build and start the services:

   ```sh
   docker compose up -d --build
   docker compose logs -f
   ```

   Visit `https://your-domain` and sign in with the configured administrator credentials. Do not expose the API or database ports directly.

PostgreSQL and uploaded files are stored in separate Docker volumes. Back up both regularly and test restoring them; protect the VPS and backups as customer data. Keep Docker and the host OS updated, restrict SSH, and use unique credentials. The app currently seeds a single administrator account and has no public registration, multi-user account management, login rate limiting, or two-factor authentication. Use a strong password and consider an upstream rate limit before exposing sign-in to the internet. Size the VPS for OCR workload and disk growth. Docker deployment cannot be verified from the development machine if Docker is unavailable.

## Workflow

1. Choose the English or Arabic certificate template for the batch, then select or drop up to 50 invoice files on **Upload documents** and press **Process documents**. The selected template is stored on every document and remains in effect during OCR retries and certificate generation.
2. The backend validates the file contents, stores them under `backend/storage/uploads/`, and uses multiple locally processed OCR passes to extract and cross-check labeled values. Arabic recognition uses the bundled Tesseract model and right-to-left label handling.
3. Use **Extract & verify** to inspect the source, correct missing/uncertain values, and approve a complete record. Required certificate fields are invoice number/date, customer name/mobile, product code/model, and serial/IMEI. Required fields with OCR confidence below 0.70 remain marked for review. Retrying OCR fills blank values only and does not overwrite existing or manually corrected values. Email, address and the invoice amounts remain editable optional fields.
4. Generate certificates from approved records. The original template is reopened for each customer; only the six corresponding value boxes on page 1 receive text. The original second page and its terms remain unchanged.
5. Preview or download a certificate, regenerate it after correcting and reapproving a record, or download all generated PDFs in one ZIP.

Original uploads, generated PDFs, temporary ZIP exports and `gecare.db` are stored under the backend directory by default. Back these up and protect the machine and storage volume as customer data. Do not expose the development server to the public internet; for remote use, add HTTPS, network access controls, rate limiting, backups and an operational secret-management solution.

## Configuration

Backend variables are documented in `backend/.env.example`. The default database is SQLite. For PostgreSQL, install the included `psycopg[binary]` dependency and set `GECARE_DATABASE_URL` to a PostgreSQL SQLAlchemy URL, for example `postgresql+psycopg://user:password@localhost/gecare`. The models use portable SQLAlchemy columns, but production schema evolution should be managed with a migration tool rather than relying on `create_all`.

Set `GECARE_CORS_ORIGINS` to the exact trusted frontend origin(s). The default allows the Vite localhost origins. `frontend/.env.example` contains the API base URL.

On the upload page, the **Certificate template** selector is separate from **Invoice source files**. Template selection is per batch; existing documents default to English for backward compatibility. The English template can still be replaced or restored in Settings, while the bundled Arabic template is an additional fixed option. Neither certificate template is sent through invoice OCR.

## Tests

From `backend`, with the virtual environment active:

```powershell
python -m pytest
```

The tests cover invoice-label extraction (using the sample's visible field strings), preservation of the original second page, and generation/ZIP separation for two customers. The sample invoice image itself is not copied into the project because it contains customer information. For an end-to-end OCR check, upload the original sample through the authenticated UI and verify the resulting values before approving; OCR output is never auto-approved.

## Storage and database

- `backend/storage/templates/`: original English and Arabic certificate templates.
- `backend/app/tessdata/`: bundled Arabic Tesseract model and its license.
- `backend/storage/uploads/<user-id>/`: private uploaded source files.
- `backend/storage/certificates/<user-id>/`: generated individual PDFs.
- `backend/storage/exports/`: short-lived ZIP responses (removed after download).
- `backend/gecare.db`: SQLite database (created at startup/with `init_db.py`).

Tables: `users`, `uploaded_documents`, `customer_records`, `certificates`, and `processing_history`.
#   G E - C A R E  
 #   G E - C A R E  
 