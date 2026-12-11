# Plan

## 1. How did you break the work into sessions?

I divided the project into smaller sessions so I could complete and test one major feature at a time.

- **Session 1 – Project Setup:** Created the backend and frontend structure, configured PostgreSQL, Prisma, Express and React.
- **Session 2 – Authentication:** Implemented user registration, login, JWT authentication, password hashing and role-based access control.
- **Session 3 – Subscription Management:** Implemented subscription creation, listing, editing, archiving, restoring and collaborator management.
- **Session 4 – Invoice Management:** Implemented invoice creation, editing, listing, filtering, sorting, pagination and invoice lifecycle operations.
- **Session 5 – Advanced Invoice Features:** Added bulk invoice generation, duplicate prevention, CSV receivables export, credit notes and invoice history.
- **Session 6 – Dashboard and Alerts:** Implemented dashboard statistics, weekly revenue chart, overdue alerts and alert dismissal.
- **Session 7 – Frontend Integration:** Connected the frontend pages with backend APIs and created reusable components and navigation.
- **Session 8 – Final Verification:** Tested the main features, fixed issues and prepared the project for submission.

## 2. What order did you build in, and why that order?

I started with project setup and database configuration because all other features depend on them.

Next, I implemented authentication and role-based access control because different users have different permissions.

After authentication, I built subscription management because invoices depend on subscriptions.

Then I implemented invoice management and its lifecycle rules. Once the basic invoice functionality was ready, I added bulk generation, credit notes, CSV export and invoice history.

Finally, I implemented the dashboard and overdue alerts because they depend on invoice data.

I connected and verified the frontend alongside these backend features. This order helped me build the application step by step without making too many changes at once.

## 3. What did you estimate versus what it actually took?

Subscription and invoice management took more time than expected because they involved ownership checks, role permissions, invoice lifecycle rules and database relationships.

Frontend integration also required additional time because I had to connect multiple APIs and handle loading states, errors and different user roles.

Testing and fixing issues took additional time, especially while checking that backend permissions and invoice rules worked correctly.

Overall, the project took more effort than I initially expected, mainly because of the business rules and frontend-backend integration.

## 4. What did you cut when you ran short?

I focused on completing all ten required assignment goals rather than spending time on optional features.

I did not implement optional stretch features such as:

- Usage-based add-on charges.
- Subscription proration.
- Customer-facing self-service billing portal.
- Reminder emails.
- Multi-currency billing.
- Tax calculation.

I prioritized authentication, subscription management, invoice lifecycle, bulk generation, dashboard, invoice history and overdue alerts because these were the core assignment requirements.

I also avoided adding unnecessary complexity and kept the implementation focused on the required functionality.
