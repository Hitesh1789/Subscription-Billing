# Decisions

## Decision 1 – Using cookies for JWT authentication

- **Chose:** Storing the JWT in an HTTP-only cookie and using Axios with `withCredentials: true`.
- **Rejected:** Keeping the token in localStorage and manually attaching it to every request.
- **Why:** I wanted the browser to send the authentication cookie automatically with API requests. It also avoids exposing the token directly to JavaScript.

## Decision 2 – Keeping the backend code separated

- **Chose:** Separate routes, controllers, middleware, services and utility files.
- **Rejected:** Writing API routes and database queries together in one large file.
- **Why:** As the project grew, keeping everything together would make it difficult to find and update code. Separating responsibilities made debugging easier and helped me reuse common functions.

## Decision 3 – Using a reusable Axios instance

- **Chose:** Creating one Axios client with a common API base URL and credentials configuration.
- **Rejected:** Using separate Axios configurations in every page.
- **Why:** I was making API requests from multiple frontend pages. Having one shared instance meant I could configure the backend URL and cookie handling in one place.

## Decision 4 – Preventing duplicate invoices during bulk generation

- **Chose:** Checking whether an invoice already exists for a subscription and billing period before generating another one.
- **Rejected:** Generating an invoice for every active subscription without checking existing records.
- **Why:** During testing, I ran bulk generation twice. The second run correctly skipped invoices that had already been created. This helped prevent duplicate billing.

## Decision 5 – Using polling for the overdue alert badge

- **Chose:** Checking the overdue alert count periodically from the navigation component.
- **Rejected:** Fetching the count only when the navigation first loads.
- **Why:** I noticed that dismissing an alert could leave the navigation badge showing an old count. I changed it to check periodically so the badge updates without requiring a page refresh.

- **Later reversed:** Initially, I relied on loading the navigation once to get the alert count. After testing, I changed that approach to periodic fetching because the count needed to stay updated while the application was open.