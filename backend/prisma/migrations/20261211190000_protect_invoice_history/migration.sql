
CREATE OR REPLACE FUNCTION prevent_immutable_record_change()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION
        'This record is permanent and cannot be updated or deleted.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER protect_invoice_events
BEFORE UPDATE OR DELETE ON "InvoiceEvent"
FOR EACH ROW
EXECUTE FUNCTION prevent_immutable_record_change();

CREATE TRIGGER protect_invoice_events_truncate
BEFORE TRUNCATE ON "InvoiceEvent"
FOR EACH STATEMENT
EXECUTE FUNCTION prevent_immutable_record_change();

CREATE TRIGGER protect_credit_notes
BEFORE UPDATE OR DELETE ON "CreditNote"
FOR EACH ROW
EXECUTE FUNCTION prevent_immutable_record_change();

CREATE TRIGGER protect_credit_notes_truncate
BEFORE TRUNCATE ON "CreditNote"
FOR EACH STATEMENT
EXECUTE FUNCTION prevent_immutable_record_change();
