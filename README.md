# Subscription Billing Management System

A web-based subscription billing system that helps a company manage customers' subscriptions, generate invoices, track payments and monitor overdue invoices.

The application provides separate access for Billing Admins and Account Managers. It also maintains invoice history so that important billing changes can be tracked.

## Features

- User registration and login with role-based access.
- Subscription creation, editing, archiving and restoration.
- Subscription ownership and collaborator management.
- Invoice creation and management.
- Invoice lifecycle: Draft → Issued → Paid.
- Invoice voiding with a reason.
- Credit notes for paid invoices.
- Invoice search, filtering, sorting and pagination.
- Bulk invoice generation with generated, skipped and failed reports.
- Receivables export as CSV.
- Dashboard with billing statistics and revenue information.
- Invoice activity timeline.
- Overdue invoice alerts with dismissal functionality.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| UI Components | shadcn/ui, Radix UI, Lucide React |
| State Management | Redux Toolkit |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | JWT, bcryptjs, HTTP-only cookies |
| Testing | Jest, Supertest |
| Backend Hosting | Render |
| Database Hosting | Supabase |

## Project Structure

```text
Subscription-Billing/
│
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── src/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── middlewares/
│   │   ├── services/
│   │   ├── db/
│   │   ├── utils/
│   │   ├── app.js
│   │   └── index.js
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── pages/
│   │   ├── store/
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
│
├── docs/
│   ├── architecture.md
│   ├── schema.md
│   ├── plan.md
│   ├── decisions.md
│   └── ai-prompts.md
│
├── README.md
└── SUBMISSION.md
```

## Local Setup

### Prerequisites

- Node.js
- PostgreSQL database
- npm

### 1. Clone the repository

```bash
git clone https://github.com/Hitesh1789/Subscription-Billing.git
cd Subscription-Billing
```

### 2. Set up the backend

```bash
cd backend
npm install
```

Create a `.env` file inside the backend folder:

```env
PORT=5000
DATABASE_URL="your_postgresql_connection_string"
JWT_SECRET="your_secret_key"
CORS_ORIGIN="http://localhost:5173"
NODE_ENV="development"
```

Generate Prisma Client and apply database migrations:

```bash
npm run prisma:generate
npx prisma migrate deploy
```

Start the backend:

```bash
npm run dev
```

Backend runs at:

```text
http://localhost:5000
```

### 3. Set up the frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file inside the frontend folder:

```env
VITE_API_URL=http://localhost:5000/api/v1
```

Start the frontend:

```bash
npm run dev
```

Open:

```text
http://localhost:5173
```

## Testing

Run backend tests:

```bash
cd backend
npm test
```

The backend test suite was run successfully with 112 passing tests across three test suites.

## Environment Variables

Do not commit `.env` files or expose database credentials, JWT secrets or other private keys.

Use the appropriate environment variables in local development and production hosting.

## Documentation

Additional project documentation is available in the `docs/` folder:

- `architecture.md` – Application architecture and request flow.
- `schema.md` – Database tables and relationships.
- `plan.md` – Development plan and work sessions.
- `decisions.md` – Technical decisions and trade-offs.
- `ai-prompts.md` – AI prompts used during development.

## Links

- **GitHub Repository:** https://github.com/Hitesh1789/Subscription-Billing
- **Live Application:** https://subscription-billing-sigma.vercel.app/login
- **Backend API:** https://subscription-billing-cov6.onrender.com/api/v1/health

## Future Improvements

- Email notifications for upcoming and overdue invoices.
- Customer self-service billing portal.
- Multi-currency support.
- Tax calculation.
- Subscription proration.

