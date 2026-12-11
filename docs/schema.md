# Schema

My application uses PostgreSQL with Prisma ORM. It has six models: User, Subscription, SubscriptionCollaborator, Invoice, CreditNote and InvoiceEvent.

## 1. Tables, Columns and Data Types

### 1. User

Stores application users and their roles.

| Column | PostgreSQL Type | Purpose |
|---|---|---|
| id | String (UUID) | Primary key |
| email | String | Unique email |
| passwordHash | String | Hashed password |
| name | String | User name |
| role | Role (Enum) | BILLING_ADMIN or ACCOUNT_MANAGER |
| createdAt | DateTime | Account creation timestamp |

### 2. Subscription

Stores customer subscription and billing details.

| Column | PostgreSQL Type | Purpose |
|---|---|---|
| id | String (UUID) | Primary key |
| customerName | String | Customer name |
| billingEmail | String | Billing email |
| planName | String | Subscription plan |
| billingCycle | BillingCycle (Enum) | MONTHLY or ANNUAL |
| price | Decimal(12,2) | Subscription price |
| startDate | Date | Subscription start date |
| ownerId | String | Owning account manager |
| archivedAt | DateTime? | Archive timestamp |
| createdAt | DateTime | Creation timestamp |
| updatedAt | DateTime | Last update timestamp |

### 3. SubscriptionCollaborator

Connects account managers with subscriptions they can collaborate on.

| Column | PostgreSQL Type | Purpose |
|---|---|---|
| subscriptionId | String | Subscription reference |
| userId | String | Collaborator reference |
| addedById | String | User who added collaborator |
| addedAt | DateTime | Date added |

The combination of subscriptionId and userId is the composite primary key.

### 4. Invoice

Stores invoices generated for subscriptions.

| Column | PostgreSQL Type | Purpose |
|---|---|---|
| id | String (UUID) | Primary key |
| subscriptionId | String | Related subscription |
| periodStart | Date | Billing period start |
| periodEnd | Date | Billing period end |
| amount | Decimal(12,2) | Invoice amount |
| dueDate | Date | Payment due date |
| status | InvoiceStatus (Enum) | DRAFT, ISSUED, PAID or VOID |
| voidReason | String? | Reason for voiding |
| issuedAt | DateTime? | Issue timestamp |
| paidAt | DateTime? | Payment timestamp |
| voidedAt | DateTime? | Void timestamp |
| alertDismissedForDueDate | Date? | Due date for which alert was dismissed |
| createdById | String | User who created invoice |
| createdAt | DateTime | Creation timestamp |
| updatedAt | DateTime | Last update timestamp |

Overdue is calculated using the invoice status and due date. It is not a separate enum status.

### 5. CreditNote

Stores corrections against paid invoices without changing the original invoice.

| Column | PostgreSQL Type | Purpose |
|---|---|---|
| id | String (UUID) | Primary key |
| invoiceId | String | Related invoice |
| amount | Decimal(12,2) | Credit amount |
| reason | String | Reason for credit |
| createdById | String | User who created it |
| createdAt | DateTime | Creation timestamp |

### 6. InvoiceEvent

Stores invoice history and timeline events.

| Column | PostgreSQL Type | Purpose |
|---|---|---|
| id | String (UUID) | Primary key |
| invoiceId | String | Related invoice |
| type | EventType (Enum) | Event type |
| fromStatus | InvoiceStatus? | Previous status |
| toStatus | InvoiceStatus? | New status |
| note | String? | Event description |
| data | Json? | Additional event information |
| actorId | String | User who performed the action |
| createdAt | DateTime | Event timestamp |

## 2. Relationships

### One-to-Many Relationships

- User → Subscription: One user can own multiple subscriptions.
- User → SubscriptionCollaborator: One user can be a collaborator on multiple subscriptions.
- User → SubscriptionCollaborator: One user can add multiple collaborators.
- User → Invoice: One user can create multiple invoices.
- User → CreditNote: One user can create multiple credit notes.
- User → InvoiceEvent: One user can perform multiple events.
- Subscription → Invoice: One subscription can have multiple invoices.
- Subscription → SubscriptionCollaborator: One subscription can have multiple collaborators.
- Invoice → CreditNote: One invoice can have multiple credit notes.
- Invoice → InvoiceEvent: One invoice can have multiple events.

### Many-to-Many Relationship

User and Subscription have a many-to-many relationship through SubscriptionCollaborator.

An account manager can collaborate on multiple subscriptions, and one subscription can have multiple collaborators.

I used a separate junction table because it also stores who added the collaborator and when.

## 3. Database Constraints and Application Constraints

### Database-level constraints

I use database constraints for data integrity:

- Primary keys identify records.
- User email has a unique constraint.
- SubscriptionCollaborator has a composite primary key on subscriptionId and userId.
- Foreign keys maintain relationships between tables.
- onDelete: Restrict prevents deleting referenced records.
- Decimal(12,2) stores financial values with two decimal places.
- Date columns store date-only values.
- Enums restrict roles, billing cycles, invoice statuses and event types.

Indexes defined in my Prisma schema:

- Subscription: ownerId.
- SubscriptionCollaborator: userId.
- Invoice: status and dueDate.
- Invoice: subscriptionId and periodStart.
- CreditNote: invoiceId.
- InvoiceEvent: invoiceId and createdAt.

### Application-level constraints

I enforce business rules in the backend:

- Only billing admins can issue, pay, void or create credit notes.
- Account managers can access only subscriptions they own or collaborate on.
- Paid invoices cannot be edited.
- Issued invoices cannot have their amount or billing period changed.
- Only Draft and Issued invoices can be voided.
- Voiding requires a reason.
- Invoice amounts and dates are validated.
- Overdue invoices are identified using status and due date.

I keep these rules in the application because they depend on user permissions and business operations.

The Prisma schema defines a regular index on subscriptionId and periodStart. It does not itself define a unique constraint for invoice periods.

## 4. Deliberate Denormalisation

I have not deliberately denormalised my database.

I use separate related tables to avoid repeating information.

For example:
- Invoice stores subscriptionId instead of repeating subscription details.
- CreditNote stores invoiceId instead of repeating invoice details.
- InvoiceEvent stores actorId instead of repeating user details.

Dashboard metrics and overdue counts are calculated from existing records rather than stored as duplicate data.

## 5. What Would Break First at 100x the Data?

If the application grows to 100 times its current data, these areas may need optimization:

1. Dashboard queries: Aggregations over large invoice tables may become slower. I would optimize queries and consider caching frequently requested metrics.
2. Invoice listing: Large offset-based pagination may become slower. I would consider cursor-based pagination.
3. Invoice timeline: Loading large histories may become expensive. I would introduce pagination.
4. Bulk generation: Processing thousands of subscriptions in one request may cause timeouts. I would use background jobs.
5. Database performance: I would review query execution plans and add indexes based on actual query patterns.

I would first monitor the real bottlenecks and optimize them instead of adding unnecessary complexity early.