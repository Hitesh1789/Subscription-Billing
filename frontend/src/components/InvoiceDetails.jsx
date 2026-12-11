import { useEffect, useState } from "react";
import {
    Clock, MessageSquare, Plus, ReceiptText,
    History, User
} from "lucide-react";
import { toast } from "sonner";
import axiosClient from "@/api/axiosClient";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

const formatDate = (date) =>
    date ? new Date(date).toLocaleDateString() : "—";

const formatMoney = (amount) =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
    }).format(Number(amount || 0));

export default function InvoiceDetails({
    invoice,
    onClose,
    isAdmin,
    onRefresh,
}) {
    const [timeline, setTimeline] = useState([]);
    const [loading, setLoading] = useState(false);
    const [note, setNote] = useState("");
    const [creditAmount, setCreditAmount] = useState("");
    const [creditReason, setCreditReason] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!invoice) return;

        const fetchTimeline = async () => {
            setLoading(true);
            try {
                const response = await axiosClient.get(
                    `/invoices/${invoice.id}/events`
                );
                setTimeline(response.data.data.timeline || []);
            } catch (error) {
                toast.error(
                    error.response?.data?.message ||
                    "Unable to load invoice timeline."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchTimeline();
    }, [invoice]);

    if (!invoice) return null;

    const submitNote = async (event) => {
        event.preventDefault();

        if (!note.trim()) {
            toast.error("Please enter a note.");
            return;
        }

        setSaving(true);
        try {
            await axiosClient.post(`/invoices/${invoice.id}/notes`, {
                note: note.trim(),
            });

            setNote("");
            toast.success("Note added successfully.");

            const response = await axiosClient.get(
                `/invoices/${invoice.id}/events`
            );
            setTimeline(response.data.data.timeline || []);
        } catch (error) {
            toast.error(
                error.response?.data?.message || "Unable to add note."
            );
        } finally {
            setSaving(false);
        }
    };

    const submitCreditNote = async (event) => {
        event.preventDefault();

        if (!creditAmount || !creditReason.trim()) {
            toast.error("Enter credit amount and reason.");
            return;
        }

        setSaving(true);
        try {
            await axiosClient.post(
                `/invoices/${invoice.id}/credit-notes`,
                {
                    amount: creditAmount,
                    reason: creditReason.trim(),
                }
            );

            setCreditAmount("");
            setCreditReason("");
            toast.success("Credit note created successfully.");

            const response = await axiosClient.get(
                `/invoices/${invoice.id}/events`
            );
            setTimeline(response.data.data.timeline || []);
            onRefresh();
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                "Unable to create credit note."
            );
        } finally {
            setSaving(false);
        }
    };

    const eventLabel = (event) => {
        if (event.type === "CREATED") return "Invoice created";
        if (event.type === "STATUS_CHANGED") {
            return `Status changed: ${event.fromStatus || "—"} → ${event.toStatus || "—"}`;
        }
        if (event.type === "DUE_DATE_CHANGED") return "Due date changed";
        if (event.type === "EDITED") return "Invoice edited";
        if (event.type === "CREDIT_NOTE") return "Credit note created";
        if (event.type === "NOTE") return "Note added";
        if (event.type === "ALERT_DISMISSED") return "Alert dismissed";
        return event.type;
    };

    return (
        <Dialog open={Boolean(invoice)} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-h-[92vh] overflow-y-auto border-white/10 bg-[#151528] text-white shadow-2xl sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-xl">
                        <ReceiptText className="text-purple-400" size={21} />
                        Invoice details
                    </DialogTitle>
                    <DialogDescription className="text-gray-400">
                        View invoice information, notes and activity history.
                    </DialogDescription>
                </DialogHeader>

                {/* Invoice summary */}
                <div className="rounded-xl border border-white/10 bg-[#202039]/70 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <p className="text-lg font-semibold text-white">
                                {invoice.subscription?.customerName || "Customer"}
                            </p>
                            <p className="mt-1 text-xs text-gray-400">
                                {invoice.subscription?.billingEmail}
                            </p>
                        </div>

                        <Badge className="rounded-full border border-purple-400/20 bg-purple-500/10 px-3 py-1 text-xs font-medium text-purple-300">
                            {invoice.status}
                        </Badge>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
                        <div>
                            <p className="text-xs text-gray-500">Amount</p>
                            <p className="mt-1 font-semibold text-white">
                                {formatMoney(invoice.amount)}
                            </p>
                        </div>

                        <div>
                            <p className="text-xs text-gray-500">Due date</p>
                            <p className="mt-1 text-sm text-gray-200">
                                {formatDate(invoice.dueDate)}
                            </p>
                        </div>

                        <div>
                            <p className="text-xs text-gray-500">Billing period</p>
                            <p className="mt-1 text-sm text-gray-200">
                                {formatDate(invoice.periodStart)} – {formatDate(invoice.periodEnd)}
                            </p>
                        </div>
                    </div>

                    {invoice.voidReason && (
                        <p className="mt-4 rounded-lg border border-rose-400/10 bg-rose-500/10 p-3 text-sm text-rose-300">
                            Void reason: {invoice.voidReason}
                        </p>
                    )}
                </div>

                {/* Credit note */}
                {isAdmin && invoice.status === "PAID" && (
                    <form
                        onSubmit={submitCreditNote}
                        className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-4"
                    >
                        <h3 className="flex items-center gap-2 text-sm font-semibold">
                            <Plus size={16} className="text-purple-400" />
                            Create credit note
                        </h3>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label className="text-gray-300">Credit Amount</Label>
                                <Input
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    value={creditAmount}
                                    onChange={(e) => setCreditAmount(e.target.value)}
                                    placeholder="0.00"
                                    className="border-white/10 bg-[#202039] text-white focus-visible:border-purple-500 focus-visible:ring-purple-500/20"
                                    required
                                />
                            </div>

                            <div className="space-y-2">
                                <Label className="text-gray-300">Reason</Label>
                                <Input
                                    value={creditReason}
                                    onChange={(e) => setCreditReason(e.target.value)}
                                    placeholder="Enter reason"
                                    className="border-white/10 bg-[#202039] text-white focus-visible:border-purple-500 focus-visible:ring-purple-500/20"
                                    required
                                />
                            </div>
                        </div>

                        <Button
                            type="submit"
                            disabled={saving}
                            size="sm"
                            className="bg-purple-600 transition hover:bg-purple-700"
                        >
                            Create credit note
                        </Button>
                    </form>
                )}

                {/* Add note */}
                <form
                    onSubmit={submitNote}
                    className="space-y-3 rounded-xl border border-white/10 bg-white/[0.03] p-4"
                >
                    <h3 className="flex items-center gap-2 text-sm font-semibold">
                        <MessageSquare size={16} className="text-purple-400" />
                        Add invoice note
                    </h3>

                    <Textarea
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Write a note about this invoice..."
                        className="min-h-20 resize-y border-white/10 bg-[#202039] text-white placeholder:text-gray-500 focus-visible:border-purple-500 focus-visible:ring-purple-500/20"
                    />

                    <div className="flex justify-end">
                        <Button
                            type="submit"
                            size="sm"
                            disabled={saving || !note.trim()}
                            className="bg-purple-600 transition hover:bg-purple-700"
                        >
                            Add note
                        </Button>
                    </div>
                </form>

                {/* Timeline */}
                <section className="space-y-4">
                    <div className="flex items-center gap-2">
                        <History size={18} className="text-purple-400" />
                        <h3 className="font-semibold text-white">
                            Invoice timeline
                        </h3>
                    </div>

                    {loading ? (
                        <p className="py-5 text-center text-sm text-gray-400">
                            Loading activity...
                        </p>
                    ) : timeline.length === 0 ? (
                        <p className="rounded-xl border border-white/10 bg-white/[0.02] p-5 text-center text-sm text-gray-400">
                            No timeline activity found.
                        </p>
                    ) : (
                        <div className="space-y-0">
                            {timeline.map((event, index) => (
                                <div key={event.id} className="relative flex gap-3 pb-5">
                                <div className="flex flex-col items-center">
                                        <div className="z-10 rounded-full border border-purple-400/20 bg-purple-500/15 p-2 text-purple-400">
                                            {event.type === "NOTE"
                                                ? <MessageSquare size={15} />
                                                : <Clock size={15} />}
                                        </div>
                                        {index !== timeline.length - 1 && (
                                            <div className="absolute bottom-0 top-10 w-px bg-white/10" />
                                        )}
                                    </div>

                                    <div className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.03] p-4">
                                        <div className="flex flex-wrap justify-between gap-2">
                                            <p className="text-sm font-medium text-white">
                                                {eventLabel(event)}
                                            </p>
                                            <span className="text-xs text-gray-500">
                                                {formatDate(event.createdAt)}
                                            </span>
                                        </div>

                                        {event.note && (
                                            <p className="mt-2 text-sm text-gray-400">
                                                {event.note}
                                            </p>
                                        )}

                                        {event.reason && (
                                            <p className="mt-2 text-sm text-gray-400">
                                                {event.reason}
                                            </p>
                                        )}

                                        {event.amount && (
                                            <p className="mt-2 text-sm text-emerald-300">
                                                Credit: {formatMoney(event.amount)}
                                            </p>
                                        )}

                                        <p className="mt-2 flex items-center gap-1 text-xs text-gray-500">
                                            <User size={12} />
                                            {event.actor?.name || "System"}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </DialogContent>
        </Dialog>
    );
}