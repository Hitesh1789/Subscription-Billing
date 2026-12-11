import { useEffect, useState } from "react";
import { toast } from "sonner";
import axiosClient from "@/api/axiosClient";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

const initialData = {
    subscriptionId: "",
    periodStart: "",
    periodEnd: "",
    amount: "",
    dueDate: "",
};

const inputClass =
    "h-11 border-white/10 bg-[#202039] text-white placeholder:text-gray-500 focus-visible:border-purple-500 focus-visible:ring-purple-500/20";

export default function InvoiceForm({
    open,
    onClose,
    onSubmit,
    invoice = null,
    saving = false,
}) {
    const [formData, setFormData] = useState(initialData);
    const [subscriptions, setSubscriptions] = useState([]);
    const isEditing = Boolean(invoice);

    useEffect(() => {
        if (!open) return;

        setFormData({
            subscriptionId: invoice?.subscriptionId || "",
            periodStart: invoice?.periodStart
                ? String(invoice.periodStart).slice(0, 10) : "",
            periodEnd: invoice?.periodEnd
                ? String(invoice.periodEnd).slice(0, 10) : "",
            amount: invoice?.amount?.toString() || "",
            dueDate: invoice?.dueDate
                ? String(invoice.dueDate).slice(0, 10) : "",
        });
    }, [open, invoice]);

    useEffect(() => {
        if (!open || isEditing) return;

        const loadSubscriptions = async () => {
            try {
                const response = await axiosClient.get("/subscriptions");
                const data = response.data.data;
                setSubscriptions(
                    Array.isArray(data) ? data : data?.subscriptions || []
                );
            } catch (error) {
                toast.error(
                    error.response?.data?.message ||
                    "Unable to load subscriptions."
                );
            }
        };

        loadSubscriptions();
    }, [open, isEditing]);

    const handleChange = (event) => {
        const { name, value } = event.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = (event) => {
        event.preventDefault();

        if (!isEditing && !formData.subscriptionId) {
            toast.error("Please select a subscription.");
            return;
        }

        if (formData.periodStart > formData.periodEnd) {
            toast.error("Period start cannot be after period end.");
            return;
        }

        const payload = {
            periodStart: formData.periodStart,
            periodEnd: formData.periodEnd,
            amount: formData.amount,
            dueDate: formData.dueDate,
        };

        if (!isEditing) {
            payload.subscriptionId = formData.subscriptionId;
        }

        onSubmit(payload);
    };

    return (
        <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
            <DialogContent className="max-h-[90vh] overflow-y-auto border-white/10 bg-[#151528] text-white shadow-2xl sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle className="text-xl">
                        {isEditing ? "Edit draft invoice" : "Create invoice"}
                    </DialogTitle>
                    <DialogDescription className="text-gray-400">
                        {isEditing
                            ? "Update the draft invoice details."
                            : "Create a new invoice for a subscription."}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-5 py-2">
                    {!isEditing && (
                        <div className="space-y-2">
                            <Label className="text-gray-300">Subscription</Label>
                            <Select
                                value={formData.subscriptionId}
                                onValueChange={(value) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        subscriptionId: value,
                                    }))
                                }
                            >
                                <SelectTrigger className={`${inputClass} w-full`}>
                                    <SelectValue placeholder="Choose subscription" />
                                </SelectTrigger>
                                <SelectContent className="border-white/10 bg-[#202039] text-gray-200">
                                    {subscriptions
                                        .filter((item) => !item.archivedAt)
                                        .map((item) => (
                                            <SelectItem key={item.id} value={item.id}>
                                                {item.customerName} — {item.planName}
                                            </SelectItem>
                                        ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                            <Label className="text-gray-300">Period start</Label>
                            <Input
                                className={inputClass}
                                type="date"
                                name="periodStart"
                                value={formData.periodStart}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="text-gray-300">Period end</Label>
                            <Input
                                className={inputClass}
                                type="date"
                                name="periodEnd"
                                value={formData.periodEnd}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="text-gray-300">Amount</Label>
                            <Input
                                className={inputClass}
                                type="number"
                                name="amount"
                                value={formData.amount}
                                onChange={handleChange}
                                min="0.01"
                                step="0.01"
                                placeholder="0.00"
                                required
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="text-gray-300">Due date</Label>
                            <Input
                                className={inputClass}
                                type="date"
                                name="dueDate"
                                value={formData.dueDate}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    </div>

                    <DialogFooter className="gap-2 border-t border-white/10 pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                            className="border-white/10 bg-white/5 text-gray-300 transition hover:bg-white/10 hover:text-white"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={saving}
                            className="bg-purple-600 text-white transition hover:bg-purple-700"
                        >
                            {saving ? "Saving..." : isEditing ? "Save changes" : "Create invoice"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}