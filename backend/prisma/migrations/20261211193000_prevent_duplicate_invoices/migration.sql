
-- Prevent duplicate active invoices for a subscription and period.
-- VOID invoices are excluded so a replacement can be created.

CREATE UNIQUE INDEX invoice_subscription_period_unique
ON "Invoice" ("subscriptionId", "periodStart")
WHERE status <> 'VOID';
