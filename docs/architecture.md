# Architecture

## 1. What are the moving pieces, and how do they talk to each other?

The project is built using a simple backend structure, where each part has a separate responsibility.

- **Node.js and Express:** Run the backend server and receive API requests.
- **Routes:** Decide which controller should handle each API request. For example, invoice-related requests go to the invoice routes.
- **Controllers:** Contain the main application logic, such as creating subscriptions, updating invoices, issuing invoices and showing dashboard data.
- **Middlewares:** Check whether a user is logged in and whether their role allows them to perform an action.
- **Prisma ORM:** Connects the backend to PostgreSQL and helps read and update database records.
- **PostgreSQL (Supabase):** Stores users, subscriptions, collaborators, invoices, credit notes and invoice history.
- **Utilities:** Handle common tasks such as sending consistent API responses, handling errors and generating JWT tokens.

These parts work together. A request comes to Express, passes through the required middleware and route, reaches the controller, and uses Prisma to communicate with PostgreSQL. The controller then sends a response back to the client.

## 2. Where does each piece run?

- **Backend:** Runs on Node.js using Express. During development, I run it locally on my computer.
- **Database:** PostgreSQL is hosted through Supabase.
- **Prisma:** Runs inside the backend and communicates with PostgreSQL using the database connection stored in environment variables.
- **API client:** I use an API testing client to send requests and check the responses.

The backend and database are separate. The backend connects to the database using the connection details in the `.env` file. Secret values are not committed to GitHub.


## 3. Request path for one user action

Example: An account manager creates an invoice for a subscription.

1. The user logs in and receives a JWT authentication cookie.
2. The user sends a request to the invoice API with the subscription ID, billing period, amount and due date.
3. Express receives the request and sends it to the invoice route.
4. The authentication middleware checks the JWT and identifies the logged-in user.
5. The invoice controller checks that the subscription exists and that the user owns it or is a collaborator.
6. The controller validates the invoice details and checks that an invoice for the same subscription and period does not already exist.
7. Prisma saves the new invoice in PostgreSQL with the `DRAFT` status. It also creates a `CREATED` event in the invoice history.
8. The controller sends a success response back to the user.

If something goes wrong, the error middleware returns an appropriate error response.

## 4. What did I decide not to build, and why?

I focused on the main subscription and invoice management requirements first. I did not include some optional features because they were outside the main assignment scope and would need additional time and logic.

- **Customer self-service portal:** Customers do not manage their own subscriptions or invoices in this version. The system is designed for internal billing admins and account managers.
- **Automatic reminder emails:** Overdue invoices can be viewed through alerts, but the system does not send email reminders.
- **Multi-currency support:** Invoice amounts use the exact decimal format defined in the database schema. Currency conversion is not included.
- **Automatic recurring jobs:** Bulk invoice generation is started by a billing admin through an API request rather than running automatically on a schedule.

I kept the design focused on the required features so that permissions, invoice status rules, payment records and invoice history remain clear and easy to maintain.