import { useCallback, useEffect, useState } from "react";
import {
    Search, Download, RefreshCw, FileText,
    ChevronLeft, ChevronRight, CalendarDays
} from "lucide-react";
import { toast } from "sonner";

import axiosClient from "@/api/axiosClient";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
    Select, SelectContent, SelectItem,
    SelectTrigger, SelectValue
} from "@/components/ui/select";
import {
    Table, TableBody, TableCell, TableHead,
    TableHeader, TableRow
} from "@/components/ui/table";
import InvoiceForm from "@/components/InvoiceForm";
import InvoiceActions from "@/components/InvoiceActions";
import InvoiceDetails from "@/components/InvoiceDetails";
import BulkInvoiceGenerator from "@/components/BulkInvoiceGenerator";

const statusStyles = {
    DRAFT: "bg-slate-500/10 text-slate-300 border-slate-500/20",
    ISSUED: "bg-blue-500/10 text-blue-300 border-blue-500/20",
    PAID: "bg-emerald-500/10 text-emerald-300 border-emerald-500/20",
    VOID: "bg-rose-500/10 text-rose-300 border-rose-500/20",
};

const formatDate = (date) =>
    date ? new Date(date).toLocaleDateString() : "—";

const formatMoney = (amount) =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
    }).format(Number(amount || 0));

export default function Invoices() {
    const user = useSelector((state) => state.auth.user);
    const isAdmin = user?.role === "BILLING_ADMIN";

    const [invoices, setInvoices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("ALL");
    const [overdue, setOverdue] = useState("ALL");
    const [sortBy, setSortBy] = useState("dueDate");
    const [sortOrder, setSortOrder] = useState("asc");
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);

    const [formOpen, setFormOpen] = useState(false);
    const [editingInvoice, setEditingInvoice] = useState(null);
    const [selectedInvoice, setSelectedInvoice] = useState(null);

    const fetchInvoices = useCallback(async () => {
        setLoading(true);
        try {
            const params = {
                search: search.trim() || undefined,
                status: status === "ALL" ? undefined : status,
                overdue: overdue === "ALL" ? undefined : overdue,
                sortBy,
                sortOrder,
                page,
                limit: 10,
            };

            const response = await axiosClient.get("/invoices", { params });
            const data = response.data.data;

            setInvoices(data.invoices || []);
            setTotal(data.total || 0);
            setTotalPages(data.totalPages || 1);
        } catch (error) {
            toast.error(error.response?.data?.message || "Unable to load invoices.");
        } finally {
            setLoading(false);
        }
    }, [search, status, overdue, sortBy, sortOrder, page]);

    useEffect(() => {
        fetchInvoices();
    }, [fetchInvoices]);

    const handleCreate = async (payload) => {
        try {
            await axiosClient.post("/invoices", payload);
            toast.success("Invoice created successfully.");
            setFormOpen(false);
            fetchInvoices();
        } catch (error) {
            toast.error(error.response?.data?.message || "Unable to create invoice.");
        }
    };

    const handleUpdate = async (payload) => {
        try {
            await axiosClient.patch(`/invoices/${editingInvoice.id}`, payload);
            toast.success("Invoice updated successfully.");
            setFormOpen(false);
            setEditingInvoice(null);
            fetchInvoices();
        } catch (error) {
            toast.error(error.response?.data?.message || "Unable to update invoice.");
        }
    };

    const openEdit = (invoice) => {
        setEditingInvoice(invoice);
        setFormOpen(true);
    };

    const openCreate = () => {
        setEditingInvoice(null);
        setFormOpen(true);
    };

    const exportReceivables = async () => {
        try {
            const response = await axiosClient.get("/invoices/receivables/export", {
                responseType: "blob",
            });

            const url = window.URL.createObjectURL(response.data);
            const link = document.createElement("a");
            link.href = url;
            link.download = "receivables.csv";
            link.click();
            window.URL.revokeObjectURL(url);
            toast.success("Receivables exported.");
        } catch {
            toast.error("Unable to export receivables.");
        }
    };

    const refresh = () => fetchInvoices();

    return (
        <div className="min-h-screen bg-[#0d0d1b] p-4 text-white sm:p-6 lg:p-8">
            <div className="mx-auto max-w-7xl space-y-7">

                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">
                            Invoices
                        </h1>
                        <p className="mt-2 text-sm text-gray-400">
                            Manage billing, payments and invoice records.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-3">
                        <Button
                            variant="outline"
                            onClick={refresh}
                            className="border-white/10 bg-white/5 text-gray-300 transition hover:bg-white/10 hover:text-white"
                        >
                            <RefreshCw size={16} className="mr-2" />
                            Refresh
                        </Button>

                        <Button
                            variant="outline"
                            onClick={exportReceivables}
                            className="border-white/10 bg-white/5 text-gray-300 transition hover:bg-white/10 hover:text-white"
                        >
                            <Download size={16} className="mr-2" />
                            Export CSV
                        </Button>
                    </div>
                </div>

                <div className="flex flex-wrap gap-3">
                    <BulkInvoiceGenerator
                        isAdmin={user?.role === "BILLING_ADMIN"}
                        onGenerated={fetchInvoices}
                    />

                    <Button onClick={() => setFormOpen(true)}>
                        Create Invoice
                    </Button>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <Card className="border-white/10 bg-[#151528] transition hover:border-violet-400/30">
                        <CardContent className="flex items-center gap-4 p-5">
                            <div className="rounded-xl bg-purple-500/15 p-3 text-purple-400">
                                <FileText size={22} />
                            </div>
                            <div>
                                <p className="text-sm text-gray-400">Total invoices</p>
                                <p className="text-2xl font-bold">{total}</p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-white/10 bg-[#151528] transition hover:border-violet-400/30">
                        <CardContent className="flex items-center gap-4 p-5">
                            <div className="rounded-xl bg-blue-500/15 p-3 text-blue-400">
                                <CalendarDays size={22} />
                            </div>
                            <div>
                                <p className="text-sm text-gray-400">Current page</p>
                                <p className="text-2xl font-bold">{page} / {totalPages}</p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="border-white/10 bg-[#151528] transition hover:border-violet-400/30">
                        <CardContent className="flex items-center gap-4 p-5">
                            <div className="rounded-xl bg-emerald-500/15 p-3 text-emerald-400">
                                <FileText size={22} />
                            </div>
                            <div>
                                <p className="text-sm text-gray-400">Displayed invoices</p>
                                <p className="text-2xl font-bold">{invoices.length}</p>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <Card className="border-white/10 bg-[#151528]">
                    <CardContent className="space-y-4 p-4 sm:p-5">
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" size={17} />
                                <Input
                                    value={search}
                                    onChange={(e) => {
                                        setSearch(e.target.value);
                                        setPage(1);
                                    }}
                                    placeholder="Search customer or email..."
                                    className="h-11 border-white/10 bg-[#202039] pl-10 text-white placeholder:text-gray-500 focus-visible:border-purple-500 focus-visible:ring-purple-500/20"
                                />
                            </div>

                            <Select value={status} onValueChange={(value) => {
                                setStatus(value);
                                setPage(1);
                            }}>
                                <SelectTrigger className="h-11 border-white/10 bg-[#202039] text-white focus:ring-purple-500/20">
                                    <SelectValue placeholder="All statuses" />
                                </SelectTrigger>
                                <SelectContent className="border-white/10 bg-[#202039] text-gray-200">
                                    <SelectItem value="ALL">All statuses</SelectItem>
                                    {["DRAFT", "ISSUED", "PAID", "VOID"].map((item) => (
                                        <SelectItem key={item} value={item}>{item}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            <Select value={overdue} onValueChange={(value) => {
                                setOverdue(value);
                                setPage(1);
                            }}>
                                <SelectTrigger className="h-11 border-white/10 bg-[#202039] text-white focus:ring-purple-500/20">
                                    <SelectValue placeholder="Overdue filter" />
                                </SelectTrigger>
                                <SelectContent className="border-white/10 bg-[#202039] text-gray-200">
                                    <SelectItem value="ALL">All invoices</SelectItem>
                                    <SelectItem value="true">Overdue only</SelectItem>
                                    <SelectItem value="false">Not overdue</SelectItem>
                                </SelectContent>
                            </Select>

                            <Select value={`${sortBy}:${sortOrder}`} onValueChange={(value) => {
                                const [field, order] = value.split(":");
                                setSortBy(field);
                                setSortOrder(order);
                                setPage(1);
                            }}>
                                <SelectTrigger className="h-11 border-white/10 bg-[#202039] text-white focus:ring-purple-500/20">
                                    <SelectValue placeholder="Sort invoices" />
                                </SelectTrigger>
                                <SelectContent className="border-white/10 bg-[#202039] text-gray-200">
                                    <SelectItem value="dueDate:asc">Due date: earliest</SelectItem>
                                    <SelectItem value="dueDate:desc">Due date: latest</SelectItem>
                                    <SelectItem value="amount:desc">Amount: high to low</SelectItem>
                                    <SelectItem value="amount:asc">Amount: low to high</SelectItem>
                                    <SelectItem value="status:asc">Status: A to Z</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </CardContent>
                </Card>

                <Card className="overflow-hidden border-white/10 bg-[#151528]">
                    <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.02] px-5 py-4">
                        <div>
                            <h2 className="font-semibold text-white">Invoice records</h2>
                            <p className="mt-1 text-xs text-gray-400">
                                {total} records found
                            </p>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="border-white/10 bg-white/[0.03] hover:bg-white/[0.03]">
                                    <TableHead className="text-gray-400">Customer</TableHead>
                                    <TableHead className="text-gray-400">Billing period</TableHead>
                                    <TableHead className="text-gray-400">Amount</TableHead>
                                    <TableHead className="text-gray-400">Due date</TableHead>
                                    <TableHead className="text-gray-400">Status</TableHead>
                                    <TableHead className="text-right text-gray-400">Actions</TableHead>
                                </TableRow>
                            </TableHeader>

                            <TableBody>
                                {loading ? (
                                    <TableRow>
                                        <TableCell colSpan={6} className="h-32 text-center text-gray-400">
                                            Loading invoices...
                                        </TableCell>
                                    </TableRow>
                                ) : invoices.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={6} className="h-36 text-center">
                                            <FileText className="mx-auto mb-2 text-gray-500" size={25} />
                                            <p className="text-gray-300">No invoices found</p>
                                            <p className="mt-1 text-xs text-gray-500">
                                                Create an invoice or change your filters.
                                            </p>
                                        </TableCell>
                                    </TableRow>
                                ) : invoices.map((invoice) => (
                                    <TableRow key={invoice.id} className="border-white/5 transition hover:bg-white/[0.03]">
                                        <TableCell>
                                            <p className="font-medium text-white">
                                                {invoice.subscription?.customerName}
                                            </p>
                                            <p className="mt-1 text-xs text-gray-500">
                                                {invoice.subscription?.billingEmail}
                                            </p>
                                        </TableCell>

                                        <TableCell className="whitespace-nowrap text-sm text-gray-300">
                                            {formatDate(invoice.periodStart)} – {formatDate(invoice.periodEnd)}
                                        </TableCell>

                                        <TableCell className="font-medium text-white">
                                            {formatMoney(invoice.amount)}
                                        </TableCell>

                                        <TableCell className="whitespace-nowrap text-sm text-gray-300">
                                            {formatDate(invoice.dueDate)}
                                        </TableCell>

                                        <TableCell>
                                            <Badge className={`rounded-full border px-3 py-1 text-xs font-medium ${statusStyles[invoice.status]}`}>
                                                {invoice.status}
                                            </Badge>
                                        </TableCell>

                                        <TableCell>
                                            <InvoiceActions
                                                invoice={invoice}
                                                isAdmin={isAdmin}
                                                onEdit={() => openEdit(invoice)}
                                                onView={() => setSelectedInvoice(invoice)}
                                                onRefresh={fetchInvoices}
                                            />
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>

                    <div className="flex flex-col items-center justify-between gap-3 border-t border-white/10 px-5 py-4 sm:flex-row">
                        <p className="text-sm text-gray-400">
                            Showing {invoices.length} of {total} invoices
                        </p>

                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={page <= 1 || loading}
                                onClick={() => setPage((prev) => prev - 1)}
                                className="border-white/10 bg-white/5 text-gray-300 transition hover:bg-white/10 hover:text-white"
                            >
                                <ChevronLeft size={16} />
                                Previous
                            </Button>

                            <span className="px-2 text-sm text-gray-300">
                                {page} / {totalPages}
                            </span>

                            <Button
                                variant="outline"
                                size="sm"
                                disabled={page >= totalPages || loading}
                                onClick={() => setPage((prev) => prev + 1)}
                                className="border-white/10 bg-white/5 text-gray-300 transition hover:bg-white/10 hover:text-white"
                            >
                                Next
                                <ChevronRight size={16} />
                            </Button>
                        </div>
                    </div>
                </Card>
            </div>

            <InvoiceForm
                open={formOpen}
                onClose={() => {
                    setFormOpen(false);
                    setEditingInvoice(null);
                }}
                onSubmit={editingInvoice ? handleUpdate : handleCreate}
                invoice={editingInvoice}
                saving={false}
            />

            <InvoiceDetails
                invoice={selectedInvoice}
                onClose={() => setSelectedInvoice(null)}
                isAdmin={isAdmin}
                onRefresh={fetchInvoices}
            />
        </div>
    );
}
