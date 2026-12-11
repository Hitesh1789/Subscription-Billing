import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
    AlertCircle,
    ArrowUpRight,
    Bell,
    CalendarDays,
    CheckCircle2,
    Clock3,
    CreditCard,
    FileText,
    LogOut,
    Plus,
    RefreshCw,
    TrendingUp,
    Wallet,
} from "lucide-react";
import { toast } from "sonner";

import axiosClient from "../api/axiosClient";
import { logout } from "../store/authSlice";

const currency = (value = 0) =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
    }).format(Number(value) || 0);

const StatCard = ({ title, value, subtitle, icon: Icon, color }) => (
    <div className="rounded-2xl border border-white/[0.07] bg-[#11182b] p-5 transition hover:-translate-y-1 hover:border-violet-400/30">
        <div className="flex items-start justify-between">
            <div>
                <p className="text-sm text-slate-400">{title}</p>
                <h2 className="mt-3 text-2xl font-semibold text-white">{value}</h2>
                <p className="mt-2 text-xs text-slate-500">{subtitle}</p>
            </div>
            <div className={`rounded-xl p-3 ${color}`}>
                <Icon size={21} />
            </div>
        </div>
    </div>
);

const statusItems = [
    { name: "Draft", key: "DRAFT", icon: FileText },
    { name: "Issued", key: "ISSUED", icon: Clock3 },
    { name: "Paid", key: "PAID", icon: CheckCircle2 },
    { name: "Void", key: "VOID", icon: AlertCircle },
];

export default function Dashboard() {
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const user = useSelector((state) => state.auth.user);

    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [loggingOut, setLoggingOut] = useState(false);

    const fetchDashboard = async () => {
        try {
            const response = await axiosClient.get("/dashboard/stats");
            setStats(response.data.data);
        } catch (error) {
            toast.error(
                error.response?.data?.message || "Unable to load dashboard data."
            );
        } finally {
            setLoading(false);
        }
    };

    const handleRefresh = () => {
        setLoading(true);
        fetchDashboard();
    };

    useEffect(() => {
        fetchDashboard();
    }, []);

    const handleLogout = async () => {
        try {
            setLoggingOut(true);

            await axiosClient.post("/auth/logout");

            dispatch(logout());
            navigate("/login");
            toast.success("Logged out successfully.");
        } catch (error) {
            toast.error(error.response?.data?.message || "Logout failed.");
        } finally {
            setLoggingOut(false);
        }
    };

    const weeklyRevenue = stats?.weeklyRevenue || [];
    const statusBreakdown = stats?.statusBreakdown || [];
    const planBreakdown = stats?.planBreakdown || [];

    const maxRevenue = Math.max(
        ...weeklyRevenue.map((item) => Number(item.revenue || 0)),
        1
    );

    const getStatusCount = (status) =>
        statusBreakdown.find((item) => item.status === status)?.count || 0;

    return (
        <div className="min-h-screen bg-[#080b18] text-white">
            <div className="mx-auto max-w-[1500px] p-5 sm:p-8">
                {/* Header */}
                <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <p className="mb-2 text-sm font-medium text-violet-400">
                            SUBSCRIPTION BILLING
                        </p>
                        <h1 className="text-3xl font-bold sm:text-4xl">Dashboard</h1>
                        <p className="mt-2 text-sm text-slate-400">
                            Welcome back, {user?.name || "there"}.
                        </p>
                    </div>

                    <div className="flex gap-3">
                        <button
                            onClick={handleRefresh}
                            disabled={loading}
                            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm text-slate-300 hover:bg-white/10"
                        >
                            <RefreshCw
                                size={16}
                                className={loading ? "animate-spin" : ""}
                            />
                            Refresh
                        </button>

                        <button
                            onClick={handleLogout}
                            disabled={loggingOut}
                            className="flex items-center gap-2 rounded-xl border border-rose-400/20 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300 hover:bg-rose-500/20"
                        >
                            <LogOut size={16} />
                            {loggingOut ? "Logging out..." : "Logout"}
                        </button>
                    </div>
                </header>

                {/* Welcome banner */}
                <section className="relative mb-8 overflow-hidden rounded-3xl border border-violet-400/20 bg-gradient-to-r from-violet-600/25 via-indigo-600/15 to-[#11182b] p-6 sm:p-8">
                    <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl" />

                    <div className="relative flex flex-wrap items-center justify-between gap-5">
                        <div>
                            <p className="text-sm text-violet-200">
                                Your business at a glance
                            </p>
                            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
                                Manage billing with confidence.
                            </h2>
                            <p className="mt-2 max-w-xl text-sm text-slate-300">
                                Track invoices, monitor collections, and stay on top of payments.
                            </p>
                        </div>

                        <button
                            onClick={() => navigate("/invoices")}
                            className="flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#17152c] hover:bg-violet-100"
                        >
                            <Plus size={17} />
                            View invoices
                        </button>
                    </div>
                </section>

                {/* Financial overview */}
                <section className="mb-8">
                    <div className="mb-4">
                        <h2 className="text-lg font-semibold">Financial overview</h2>
                        <p className="mt-1 text-xs text-slate-500">
                            Current billing summary
                        </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <StatCard
                            title="Issued this month"
                            value={loading ? "..." : stats?.issuedThisMonth ?? 0}
                            subtitle="Invoices issued this month"
                            icon={FileText}
                            color="bg-blue-500/15 text-blue-300"
                        />

                        <StatCard
                            title="Collected this month"
                            value={
                                loading ? "..." : currency(stats?.collectedThisMonth)
                            }
                            subtitle="Payments received this month"
                            icon={Wallet}
                            color="bg-emerald-500/15 text-emerald-300"
                        />

                        <StatCard
                            title="Total receivables"
                            value={
                                loading ? "..." : currency(stats?.totalReceivables)
                            }
                            subtitle="Outstanding issued invoices"
                            icon={CreditCard}
                            color="bg-violet-500/15 text-violet-300"
                        />

                        <StatCard
                            title="Overdue invoices"
                            value={loading ? "..." : stats?.overdueInvoices ?? 0}
                            subtitle="Issued invoices past due date"
                            icon={AlertCircle}
                            color="bg-rose-500/15 text-rose-300"
                        />
                    </div>
                </section>

                {/* Revenue and invoice status */}
                <section className="grid gap-6 xl:grid-cols-3">
                    <div className="rounded-2xl border border-white/[0.07] bg-[#11182b] p-6 xl:col-span-2">
                        <div className="mb-6 flex items-center justify-between">
                            <div>
                                <h2 className="font-semibold">Weekly revenue</h2>
                                <p className="mt-1 text-xs text-slate-500">
                                    Payments collected over the last 8 weeks
                                </p>
                            </div>
                            <div className="rounded-xl bg-emerald-500/10 p-2.5 text-emerald-300">
                                <TrendingUp size={20} />
                            </div>
                        </div>

                        {loading ? (
                            <div className="h-52 animate-pulse rounded-xl bg-white/5" />
                        ) : weeklyRevenue.length === 0 ? (
                            <div className="flex h-52 items-center justify-center text-sm text-slate-500">
                                No revenue data available.
                            </div>
                        ) : (
                            <div className="flex h-52 items-end gap-3 border-b border-white/10 pb-2">
                                {weeklyRevenue.map((item, index) => {
                                    const amount = Number(item.revenue || 0);
                                    const height = Math.max((amount / maxRevenue) * 100, 4);

                                    const weekLabel = item.weekStart
                                        ? new Date(`${item.weekStart}T00:00:00Z`).toLocaleDateString(
                                            "en-IN",
                                            { day: "2-digit", month: "short", timeZone: "UTC" }
                                        )
                                        : `Week ${index + 1}`;

                                    return (
                                        <div
                                            key={item.weekStart || index}
                                            className="group flex h-full flex-1 flex-col items-center justify-end gap-2"
                                        >
                                            <span className="hidden text-[10px] text-slate-400 group-hover:block">
                                                {currency(amount)}
                                            </span>

                                            <div
                                                className="w-full max-w-12 rounded-t-lg bg-gradient-to-t from-violet-700 to-indigo-400 transition-all group-hover:from-fuchsia-600"
                                                style={{ height: `${height}%` }}
                                                title={currency(amount)}
                                            />

                                            <span className="text-[10px] text-slate-500">
                                                {weekLabel}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Invoice status */}
                    <div className="rounded-2xl border border-white/[0.07] bg-[#11182b] p-6">
                        <h2 className="font-semibold">Invoice status</h2>
                        <p className="mt-1 text-xs text-slate-500">
                            Invoice count by status
                        </p>

                        <div className="mt-6 space-y-5">
                            {statusItems.map((item) => {
                                const Icon = item.icon;

                                return (
                                    <div
                                        key={item.key}
                                        className="flex items-center justify-between"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="rounded-lg bg-white/[0.06] p-2 text-slate-300">
                                                <Icon size={17} />
                                            </div>
                                            <span className="text-sm text-slate-300">
                                                {item.name}
                                            </span>
                                        </div>

                                        <span className="text-sm font-semibold text-white">
                                            {loading ? "..." : getStatusCount(item.key)}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </section>

                {/* Plan breakdown */}
                <section className="mt-6 rounded-2xl border border-white/[0.07] bg-[#11182b] p-6">
                    <h2 className="font-semibold">Plan breakdown</h2>
                    <p className="mt-1 text-xs text-slate-500">
                        Invoice distribution by subscription plan
                    </p>

                    {loading ? (
                        <p className="mt-5 text-sm text-slate-500">Loading plans...</p>
                    ) : planBreakdown.length === 0 ? (
                        <p className="mt-5 text-sm text-slate-500">
                            No plan data available.
                        </p>
                    ) : (
                        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {planBreakdown.map((plan) => (
                                <div
                                    key={plan.planName}
                                    className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-4"
                                >
                                    <p className="text-sm text-slate-400">{plan.planName}</p>
                                    <p className="mt-2 text-xl font-semibold text-white">
                                        {plan.count}
                                    </p>
                                    <p className="text-xs text-slate-500">Invoices</p>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                {/* Quick links */}
                <section className="mt-6 grid gap-4 sm:grid-cols-3">
                    <button
                        onClick={() => navigate("/subscriptions")}
                        className="flex items-center justify-between rounded-2xl border border-white/[0.07] bg-[#11182b] p-5 text-left transition hover:border-violet-400/30"
                    >
                        <div>
                            <p className="font-semibold">Subscriptions</p>
                            <p className="mt-1 text-xs text-slate-500">
                                Manage customer plans
                            </p>
                        </div>
                        <ArrowUpRight className="text-violet-300" />
                    </button>

                    <button
                        onClick={() => navigate("/invoices")}
                        className="flex items-center justify-between rounded-2xl border border-white/[0.07] bg-[#11182b] p-5 text-left transition hover:border-violet-400/30"
                    >
                        <div>
                            <p className="font-semibold">Invoices</p>
                            <p className="mt-1 text-xs text-slate-500">
                                View and manage invoices
                            </p>
                        </div>
                        <ArrowUpRight className="text-violet-300" />
                    </button>

                    <button
                        onClick={() => navigate("/alerts")}
                        className="flex items-center justify-between rounded-2xl border border-white/[0.07] bg-[#11182b] p-5 text-left transition hover:border-violet-400/30"
                    >
                        <div>
                            <p className="font-semibold">Overdue alerts</p>
                            <p className="mt-1 text-xs text-slate-500">
                                Check pending payments
                            </p>
                        </div>
                        <Bell className="text-violet-300" />
                    </button>
                </section>

                <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-5 text-xs text-slate-600">
                    <span>Subscription Billing Management</span>
                    <span className="flex items-center gap-1">
                        <CalendarDays size={13} />
                        Billing overview
                    </span>
                </footer>
            </div>
        </div>
    );
}