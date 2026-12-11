import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Bell, CalendarDays, RefreshCw, XCircle } from "lucide-react";
import { toast } from "sonner";
import axiosClient from "../api/axiosClient";
import { useSelector } from "react-redux";

const currency = (value = 0) =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    }).format(Number(value) || 0);

const formatDate = (value) => {
    if (!value) return "—";

    return new Date(`${String(value).slice(0, 10)}T00:00:00`)
        .toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
};

export default function Alerts() {
    const [alerts, setAlerts] = useState([]);
    const [count, setCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [dismissingId, setDismissingId] = useState(null);

    // The backend already filters alerts according to the user's access.
    const fetchAlerts = useCallback(async () => {
        try {
            const response = await axiosClient.get("/alerts");
            const result = response.data.data;

            setAlerts(result?.alerts || []);
            setCount(result?.count || 0);
        } catch (error) {
            toast.error(
                error.response?.data?.message || "Unable to load overdue alerts."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAlerts();
    }, [fetchAlerts]);

    const handleDismiss = async (invoiceId) => {
        try {
            setDismissingId(invoiceId);

            await axiosClient.patch(`/alerts/${invoiceId}/dismiss`);

            toast.success("Overdue alert dismissed.");
            await fetchAlerts();
        } catch (error) {
            toast.error(
                error.response?.data?.message || "Unable to dismiss alert."
            );
        } finally {
            setDismissingId(null);
        }
    };

    const user = useSelector((state) => state.auth.user);
    const isAdmin = user?.role === "BILLING_ADMIN";

    return (
        <div className="min-h-screen bg-[#080b18] p-5 text-white sm:p-8">
            <div className="mx-auto max-w-[1200px]">
                <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="mb-2 text-sm font-medium text-rose-400">
                            BILLING MONITOR
                        </p>
                        <h1 className="text-3xl font-bold">Overdue Alerts</h1>
                        <p className="mt-2 text-sm text-slate-400">
                            Track issued invoices that have passed their due date.
                        </p>
                    </div>

                    <button
                        onClick={() => {
                            setLoading(true);
                            fetchAlerts();
                        }}
                        disabled={loading}
                        className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-slate-300 hover:bg-white/10 disabled:opacity-50"
                    >
                        <RefreshCw
                            size={16}
                            className={loading ? "animate-spin" : ""}
                        />
                        Refresh
                    </button>
                </header>

                <section className="mb-6 rounded-2xl border border-rose-400/20 bg-rose-500/[0.08] p-5">
                    <div className="flex items-center gap-4">
                        <div className="rounded-xl bg-rose-500/15 p-3 text-rose-300">
                            <Bell size={24} />
                        </div>
                        <div>
                            <p className="text-sm text-slate-400">
                                Active overdue alerts
                            </p>
                            <p className="mt-1 text-3xl font-bold text-white">
                                {loading ? "..." : count}
                            </p>
                        </div>
                    </div>
                </section>

                {loading ? (
                    <div className="rounded-2xl border border-white/[0.07] bg-[#11182b] p-8 text-center text-slate-400">
                        Loading overdue invoices...
                    </div>
                ) : alerts.length === 0 ? (
                    <div className="rounded-2xl border border-white/[0.07] bg-[#11182b] px-6 py-14 text-center">
                        <div className="mx-auto mb-4 w-fit rounded-full bg-emerald-500/10 p-4 text-emerald-300">
                            <AlertCircle size={30} />
                        </div>
                        <h2 className="text-lg font-semibold">
                            No overdue invoices
                        </h2>
                        <p className="mt-2 text-sm text-slate-400">
                            All visible issued invoices are up to date.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {alerts.map((invoice) => (
                            <article
                                key={invoice.id}
                                className="rounded-2xl border border-white/[0.07] bg-[#11182b] p-5 transition hover:border-rose-400/20"
                            >
                                <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                                    <div className="min-w-0 flex-1">
                                        <div className="mb-3 flex flex-wrap items-center gap-2">
                                            <span className="rounded-full border border-rose-400/20 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-300">
                                                OVERDUE
                                            </span>
                                            <span className="text-xs text-slate-500">
                                                Invoice #{invoice.id}
                                            </span>
                                        </div>

                                        <h2 className="text-lg font-semibold text-white">
                                            {invoice.subscription?.customerName || "Unknown customer"}
                                        </h2>

                                        <p className="mt-1 text-sm text-slate-400">
                                            {invoice.subscription?.billingEmail || "No billing email"}
                                        </p>

                                        <p className="mt-1 text-xs text-slate-500">
                                            Plan: {invoice.subscription?.planName || "—"}
                                        </p>

                                        <div className="mt-4 flex flex-wrap gap-5">
                                            <div>
                                                <p className="text-xs text-slate-500">
                                                    Invoice amount
                                                </p>
                                                <p className="mt-1 font-semibold text-white">
                                                    {currency(invoice.amount)}
                                                </p>
                                            </div>

                                            <div>
                                                <p className="flex items-center gap-1 text-xs text-slate-500">
                                                    <CalendarDays size={13} />
                                                    Due date
                                                </p>
                                                <p className="mt-1 font-semibold text-rose-300">
                                                    {formatDate(invoice.dueDate)}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    {isAdmin && (
                                        <button
                                            onClick={() => handleDismiss(invoice.id)}
                                            disabled={dismissingId === invoice.id}
                                            className="flex shrink-0 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-slate-300 hover:border-rose-400/30 hover:bg-rose-500/10 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            <XCircle size={16} />
                                            {dismissingId === invoice.id
                                                ? "Dismissing..."
                                                : "Dismiss alert"}
                                        </button>
                                    )}
                                </div>
                            </article>
                        ))}
                    </div>
                )}

                <p className="mt-6 text-xs text-slate-600">
                    Overdue means an invoice is still ISSUED and its due date is before today.
                </p>
            </div>
        </div>
    );
}