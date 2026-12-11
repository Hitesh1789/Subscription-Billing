
import { useState } from "react";
import { toast } from "sonner";
import { FilePlus, CheckCircle, SkipForward, XCircle } from "lucide-react";

import axiosClient from "@/api/axiosClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

const getReportData = (response) =>
    response?.data?.data?.generated
        ? response.data.data
        : response?.data?.data?.data || response?.data?.data || response?.data;

function ReportSection({ title, items, type }) {
    const styles = {
        generated: "border-emerald-500/20 bg-emerald-500/5",
        skipped: "border-amber-500/20 bg-amber-500/5",
        failed: "border-red-500/20 bg-red-500/5",
    };

    const icons = {
        generated: <CheckCircle size={18} className="text-emerald-400" />,
        skipped: <SkipForward size={18} className="text-amber-400" />,
        failed: <XCircle size={18} className="text-red-400" />,
    };

    return (
        <div className={`rounded-xl border p-4 ${styles[type]}`}>
            <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    {icons[type]}
                    <h3 className="font-semibold text-white">{title}</h3>
                </div>
                <span className="rounded-full bg-white/10 px-3 py-1 text-sm text-white">
                    {items.length}
                </span>
            </div>

            {items.length === 0 ? (
                <p className="text-sm text-gray-400">No records.</p>
            ) : (
                <div className="max-h-40 space-y-2 overflow-y-auto">
                    {items.map((item, index) => {
                        const customer =
                            item.customerName ||
                            item.subscription?.customerName ||
                            item.subscriptionId ||
                            item.invoiceId ||
                            `Record ${index + 1}`;

                        const reason =
                            item.reason ||
                            item.message ||
                            item.error ||
                            "";

                        return (
                            <div
                                key={item.id || item.subscriptionId || index}
                                className="rounded-lg bg-black/20 p-3"
                            >
                                <p className="text-sm font-medium text-white">
                                    {customer}
                                </p>
                                {reason && (
                                    <p className="mt-1 text-xs text-gray-400">
                                        {reason}
                                    </p>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default function BulkInvoiceGenerator({ isAdmin, onGenerated }) {
    const [open, setOpen] = useState(false);
    const [dueDate, setDueDate] = useState("");
    const [loading, setLoading] = useState(false);
    const [report, setReport] = useState(null);

    if (!isAdmin) return null;

    const handleGenerate = async (event) => {
        event.preventDefault();

        if (!dueDate) {
            toast.error("Please select an invoice due date.");
            return;
        }

        setLoading(true);
        setReport(null);

        try {
            const response = await axiosClient.post(
                "/invoices/bulk-generate",
                { dueDate }
            );

            const result = getReportData(response);

            const normalizedReport = {
                generated: result?.generated || [],
                skipped: result?.skipped || [],
                failed: result?.failed || [],
            };

            setReport(normalizedReport);

            toast.success(
                `Generation completed: ${normalizedReport.generated.length} generated.`
            );

            onGenerated?.();
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                "Bulk invoice generation failed."
            );
        } finally {
            setLoading(false);
        }
    };

    const closeDialog = () => {
        if (loading) return;
        setOpen(false);
        setReport(null);
        setDueDate("");
    };

    return (
        <>
            <Button
                onClick={() => setOpen(true)}
                className="bg-purple-600 text-white hover:bg-purple-700"
            >
                <FilePlus size={17} className="mr-2" />
                Generate Invoices
            </Button>

            <Dialog open={open} onOpenChange={(value) => !value && closeDialog()}>
                <DialogContent className="max-h-[90vh] overflow-y-auto border-white/10 bg-[#151528] text-white sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle className="text-xl">
                            Bulk Invoice Generation
                        </DialogTitle>
                        <DialogDescription className="text-gray-400">
                            Generate invoices for all active subscriptions
                            for the current billing period.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleGenerate} className="space-y-4">
                        <div className="space-y-2">
                            <Label className="text-gray-300">
                                Invoice Due Date
                            </Label>
                            <Input
                                type="date"
                                value={dueDate}
                                onChange={(event) =>
                                    setDueDate(event.target.value)
                                }
                                required
                                className="border-white/10 bg-[#202039] text-white"
                            />
                        </div>

                        <DialogFooter>
                            <Button
                                type="submit"
                                disabled={loading || !dueDate}
                                className="bg-purple-600 hover:bg-purple-700"
                            >
                                {loading ? "Generating..." : "Generate Invoices"}
                            </Button>
                        </DialogFooter>
                    </form>

                    {report && (
                        <div className="space-y-3 border-t border-white/10 pt-4">
                            <h3 className="font-semibold text-white">
                                Generation Report
                            </h3>

                            <div className="grid grid-cols-3 gap-2">
                                <div className="rounded-lg bg-emerald-500/10 p-3 text-center">
                                    <p className="text-xl font-bold text-emerald-400">
                                        {report.generated.length}
                                    </p>
                                    <p className="text-xs text-gray-400">
                                        Generated
                                    </p>
                                </div>

                                <div className="rounded-lg bg-amber-500/10 p-3 text-center">
                                    <p className="text-xl font-bold text-amber-400">
                                        {report.skipped.length}
                                    </p>
                                    <p className="text-xs text-gray-400">
                                        Skipped
                                    </p>
                                </div>

                                <div className="rounded-lg bg-red-500/10 p-3 text-center">
                                    <p className="text-xl font-bold text-red-400">
                                        {report.failed.length}
                                    </p>
                                    <p className="text-xs text-gray-400">
                                        Failed
                                    </p>
                                </div>
                            </div>

                            <ReportSection
                                title="Generated Invoices"
                                items={report.generated}
                                type="generated"
                            />

                            <ReportSection
                                title="Skipped Invoices"
                                items={report.skipped}
                                type="skipped"
                            />

                            <ReportSection
                                title="Failed Invoices"
                                items={report.failed}
                                type="failed"
                            />

                            <Button
                                type="button"
                                variant="outline"
                                onClick={closeDialog}
                                className="w-full border-white/10 bg-transparent text-white"
                            >
                                Close Report
                            </Button>
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
