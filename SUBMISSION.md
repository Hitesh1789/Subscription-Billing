# Submission

## Links

- **GitHub repository:** https://github.com/Hitesh1789/Subscription-Billing
- **Live application:** https://subscription-billing-sigma.vercel.app/login
- **Backend API:** https://subscription-billing-cov6.onrender.com/api/v1/healt

## Notes for the reviewer

This project was developed using React, Node.js, Express, Prisma and PostgreSQL.

The application has two roles: Billing Admin and Account Manager. Role permissions are enforced on the backend.

The backend test suite currently has 112 passing tests across three test suites.

The backend is being deployed on Render, with Supabase as the PostgreSQL database. Live URLs will be added after deployment is verified.

## Demo credentials

Please update these credentials after creating and testing the demo accounts in the deployed application.

| Role | Email | Password |
|---|---|---|
| Billing Admin | ram@example.com | Ram@123 |
| Account Manager | manager2@test.com | 123456 |

## Stack

| Layer | What you used | Why |
|---|---|---|
| Frontend | React, Vite, Tailwind CSS, shadcn/ui | To build a responsive and reusable user interface. |
| Backend | Node.js and Express.js | To build REST APIs and handle business logic. |
| Database | PostgreSQL with Prisma ORM | To store relational billing data and manage database queries. |
| Authentication | JWT and bcryptjs | To authenticate users and protect passwords. |
| State Management | Redux Toolkit | To manage frontend authentication state. |
| Testing | Jest and Supertest | To test backend functionality and API behaviour. |
| Hosting | Render and Supabase planned | To host the backend and managed PostgreSQL database. |

## Goal Checklist

| # | Goal | Status | Notes |
|---|---|---|---|
| 1 | Accounts and roles | Done | Authentication and backend role-based access control. |
| 2 | Subscriptions | Done | Create, edit, archive and restore subscriptions. |
| 3 | Invoices | Done | Invoice creation, editing and subscription association. |
| 4 | Invoice lifecycle | Done | Draft, Issued, Paid, Void and credit notes with validation. |
| 5 | Collaborators | Done | Add and manage subscription collaborators. |
| 6 | Finding invoices | Done | Server-side search, filters, sorting and pagination. |
| 7 | Bulk invoice generation | Done | Generated, skipped and failed report, plus CSV export. |
| 8 | Dashboard | Done | Billing statistics, status and plan breakdown, weekly revenue. |
| 9 | Invoice history | Done | Invoice events, notes, status changes and credit notes. |
| 10 | Overdue alerts | Done | Alert list, navigation count and admin dismissal. |

## How much time did you actually spend?

## How much time did you actually spend?

I spent approximately **13 hours** completing the project.

| Activity                      |   Time spent |
| ----------------------------- | -----------: |
| Planning and database schema  |      2 hours |
| Backend development           |      4 hours |
| Frontend development          |      3 hours |
| Debugging and API integration |      2 hours |
| Testing and fixing issues     |       1 hour |
| Deployment and hosting setup  |       1 hour |
| **Total**                     | **13 hours** |

Most of my time went into backend and frontend development. I also spent time fixing integration issues, testing the main features and configuring deployment.


## What would you do next, with another 12 hours?

I would focus on improving the application's reliability and user experience.

- Add email notifications for upcoming and overdue invoices.
- Add more integration tests using a real PostgreSQL test database.
- Improve error handling and form validation.
- Add better reporting and filtering options.

## What are you least happy with in this codebase, and why?
The main area I would like to improve is integration testing with a real PostgreSQL database. The current backend tests use mocked Prisma operations, which are useful for checking business logic but do not cover every real database interaction.

I would also like to improve the deployment process and add more automated checks before releasing changes.