# NGN Campus CRM

Production full-stack Campus & Student Lifecycle CRM built for **Neural Gen-AI Networks** (Ed-Tech IT Training).

Manages the complete student lifecycle: **Enquiry → Follow-up → Enrollment → Attendance → Fees & Receipts → Reports**.

---

## Tech Stack

- **Frontend**: Vite + React 18 + TypeScript + Tailwind CSS, React Router, TanStack Query, React Hook Form + Zod, Recharts, Lucide React, date-fns, react-hot-toast, Zustand
- **Backend**: Node.js + Express + TypeScript, JWT (access + refresh token rotation), bcryptjs, Zod, Helmet, CORS, Rate Limiting, Multer, PDFKit, QRCode, Swagger UI
- **Database**: MySQL (Hostinger) with Prisma ORM

---

## Folder Structure

```
ngn-campus-crm/
├── package.json              # Root scripts
├── .env.example
├── README.md
├── client/                   # Vite + React 18 + Tailwind frontend
│   ├── .env.example
│   └── src/
│       ├── components/       # UI primitives (DataTable, Modal, Drawer, etc.) & AppShell
│       ├── lib/              # Axios client (with refresh retry), queryClient, utils
│       ├── pages/            # Dashboard, Enquiries (Table+Kanban), Public Form, Follow-ups, Students, Courses, Batches, Attendance, Fees, Reports, Users, Settings
│       ├── routes/           # Role-guarded React Router setup
│       └── store/            # Zustand auth & dark mode store
└── server/                   # Express + Prisma backend
    ├── .env.example
    ├── prisma/
    │   ├── schema.prisma     # Full MySQL schema
    │   └── seed.ts           # Seed script
    ├── uploads/              # Local uploads (photos, documents, receipts)
    └── src/
        ├── config/           # Env validation, Prisma client, JWT helpers
        ├── integrations/     # WhatsApp, SMS, Email service interfaces (mocked)
        ├── middleware/       # Auth, RoleGuard, Zod validate, Multer, RateLimiter, ErrorHandler
        ├── modules/          # auth, users, courses, batches, enquiries, followups, students, attendance, fees, dashboard, reports, settings, notifications
        ├── swagger/          # OpenAPI 3.0 spec at /api/docs
        ├── tests/            # Core integration tests
        └── utils/            # PDFKit receipts & admission forms, lead score, pagination, auditLog
```

---

## Quick Start

### 1. Install Dependencies

```bash
cd ngn-campus-crm
cd server && npm install
cd ../client && npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env` in both `server/` and `client/`:

```bash
# server/.env
DATABASE_URL="mysql://USER:PASSWORD@HOST:3306/DATABASE"
JWT_SECRET="your_super_secret_jwt_key_min_32_chars"
JWT_REFRESH_SECRET="your_super_secret_refresh_key_min_32_chars"
PORT=4000
CORS_ORIGIN="http://localhost:5173"

# client/.env
VITE_API_URL=http://localhost:4000/api
```

### 3. Sync Database & Seed Sample Data

```bash
cd server
npx prisma generate
npx prisma db push
npx prisma db seed
```

### 4. Run Development Servers

In two terminals (from `ngn-campus-crm`):

```bash
# Terminal 1 (Backend on http://localhost:4000)
cd server && npm run dev

# Terminal 2 (Frontend on http://localhost:5173)
cd client && npm run dev
```

- **App URL**: http://localhost:5173
- **Public Website Enquiry Form**: http://localhost:5173/enquiry
- **API Swagger Docs**: http://localhost:4000/api/docs

### 5. Run Core Tests

```bash
cd server && npm test
```

---

## Default Login Credentials

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@ngn.com` | `Admin@123` |
| **Counselor 1** | `priya@ngn.com` | `Priya@123` |
| **Counselor 2** | `arjun@ngn.com` | `Arjun@123` |
| **Trainer 1** | `ravi@ngn.com` | `Ravi@123` |
| **Trainer 2** | `meena@ngn.com` | `Meena@123` |
| **Accounts** | `accounts@ngn.com` | `Accounts@123` |

---

## Key Modules & Workflows

- **Enquiries**: Table + Drag-and-Drop Kanban across 9 stages, duplicate phone/email detection, CSV import/export, and embed-ready `/enquiry` form.
- **Follow-ups**: Today, Overdue (red badge), Upcoming, and Completed tabs with one-click `tel:`, pre-filled WhatsApp templates (`{{name}}`, `{{course}}`, `{{demo_date}}`), and Mark Done + Schedule Next.
- **Students & Enrollment**: One-click conversion from Enquiry or Direct Admission (`NGN-YYYY-0001`), batch transfer with audit history, photo/ID uploads, and Printable Admission Confirmation PDF.
- **Attendance**: Mobile-friendly one-tap P/A/L/E marking, Holiday/Cancel toggle, Monthly Register grid with `<75%` low-attendance alerts, Daily QR self check-in (`/attendance/checkin/:token`), and absentee WhatsApp alerts.
- **Fees & Receipts**: Installment schedules, Dues Tracker, payment recording (Cash/UPI/Card/Bank/Cheque), and sequential branded PDF receipts (`NGN-RCP-00001`).
- **Dashboards & Reports**: Role-specific dashboards with Recharts visualizations, 6+ filterable CSV reports, Audit Log, Global Search, Notifications Bell, and Dark Mode.
