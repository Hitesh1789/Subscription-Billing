import { useEffect, useState } from "react";
import {
    X,
    CreditCard,
    User,
    CalendarDays,
    Plus,
    Building2,
    Mail,
    IndianRupee,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    SelectSeparator,
} from "@/components/ui/select";

const initialFormData = {
    customerName: "",
    billingEmail: "",
    billingCycle: "MONTHLY",
    price: "",
    startDate: "",
    ownerId: "",
};

const inputClass =
    "h-12 w-full rounded-xl border border-white/10 bg-[#202039] px-4 text-sm text-white shadow-sm transition placeholder:text-gray-500 focus-visible:border-purple-500 focus-visible:ring-2 focus-visible:ring-purple-500/20";

const selectClass =
    "h-12 w-full rounded-xl border border-white/10 bg-[#202039] px-4 text-sm text-white shadow-sm transition focus:ring-2 focus:ring-purple-500/20";

const labelClass = "text-sm font-medium text-gray-300";

function SubscriptionForm({
    open,
    onClose,
    onSubmit,
    user,
    subscription = null,
    saving = false,
    plans = [],
    accountManagers = [],
}) {
    const isAdmin = user?.role === "BILLING_ADMIN";
    const isEditing = Boolean(subscription);

    const [formData, setFormData] = useState(initialFormData);
    const [planChoice, setPlanChoice] = useState("");
    const [customPlanName, setCustomPlanName] = useState("");

    useEffect(() => {
        if (!open) return;

        const existingPlan = subscription?.planName || "";

        setFormData({
            customerName: subscription?.customerName || "",
            billingEmail: subscription?.billingEmail || "",
            billingCycle: subscription?.billingCycle || "MONTHLY",
            price: subscription?.price?.toString() || "",
            startDate: subscription?.startDate
                ? String(subscription.startDate).slice(0, 10)
                : "",
            ownerId: subscription?.ownerId || "",
        });

        setPlanChoice(existingPlan);
        setCustomPlanName("");
    }, [open, subscription]);

    if (!open) return null;

    const handleChange = (event) => {
        const { name, value } = event.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleSubmit = (event) => {
        event.preventDefault();

        const finalPlanName =
            planChoice === "__custom__"
                ? customPlanName.trim()
                : planChoice.trim();

        if (!finalPlanName) {
            toast.error("Please select or enter a plan name.");
            return;
        }

        if (isAdmin && !isEditing && !formData.ownerId) {
            toast.error("Please select an account manager.");
            return;
        }

        const payload = {
            ...formData,
            planName: finalPlanName,
        };

        if (!isEditing && !isAdmin) {
            payload.ownerId = user.id;
        }

        if (isEditing) {
            delete payload.ownerId;
        }

        onSubmit(payload);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-md sm:p-5">
            <div className="my-auto flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#151528] shadow-2xl shadow-purple-950/40">

                {/* Header */}
                <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-gradient-to-r from-purple-600/15 via-[#151528] to-[#151528] px-5 py-5 sm:px-7">
                    <div className="flex items-center gap-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-purple-400/20 bg-purple-500/15 text-purple-400">
                            <CreditCard size={23} />
                        </div>

                        <div>
                            <h2 className="text-lg font-semibold tracking-tight text-white sm:text-xl">
                                {isEditing ? "Edit Subscription" : "Create Subscription"}
                            </h2>
                            <p className="mt-1 text-xs text-gray-400 sm:text-sm">
                                {isEditing
                                    ? "Update your subscription details"
                                    : "Add a new customer subscription"}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        aria-label="Close form"
                        className="rounded-xl border border-white/10 p-2 text-gray-400 transition hover:border-white/20 hover:bg-white/10 hover:text-white disabled:opacity-50"
                    >
                        <X size={19} />
                    </button>
                </div>

                {/* Form body */}
                <form
                    onSubmit={handleSubmit}
                    className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-7"
                >
                    {/* Customer information */}
                    <section className="space-y-4">
                        <div className="flex items-center gap-2">
                            <Building2 size={17} className="text-purple-400" />
                            <h3 className="text-sm font-semibold text-white">
                                Customer Information
                            </h3>
                        </div>

                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                            <div className="space-y-2">
                                <Label className={labelClass}>
                                    Customer Name
                                </Label>
                                <Input
                                    className={inputClass}
                                    name="customerName"
                                    value={formData.customerName}
                                    onChange={handleChange}
                                    placeholder="Enter customer name"
                                    required
                                />
                            </div>

                            <div className="space-y-2">
                                <Label className={labelClass}>
                                    Billing Email
                                </Label>
                                <div className="relative">
                                    <Mail
                                        size={16}
                                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
                                    />
                                    <Input
                                        className={`${inputClass} pl-11`}
                                        name="billingEmail"
                                        type="email"
                                        value={formData.billingEmail}
                                        onChange={handleChange}
                                        placeholder="customer@example.com"
                                        required
                                    />
                                </div>
                            </div>
                        </div>
                    </section>

                    <div className="border-t border-white/10" />

                    {/* Plan and billing */}
                    <section className="space-y-4">
                        <div className="flex items-center gap-2">
                            <CreditCard size={17} className="text-purple-400" />
                            <h3 className="text-sm font-semibold text-white">
                                Plan & Billing
                            </h3>
                        </div>

                        <div className="space-y-5">
                            {/* Plan name */}
                            <div className="space-y-2">
                                <Label className={labelClass}>
                                    Plan Name
                                </Label>

                                <Select
                                    value={planChoice}
                                    onValueChange={(value) => {
                                        setPlanChoice(value);
                                        setCustomPlanName("");
                                    }}
                                >
                                    <SelectTrigger className={selectClass}>
                                        <SelectValue placeholder="Select a subscription plan" />
                                    </SelectTrigger>

                                    <SelectContent
                                        position="popper"
                                        className="z-[100] border border-white/10 bg-[#202039] text-white"
                                    >
                                        {plans.map((plan) => (
                                            <SelectItem
                                                key={plan}
                                                value={plan}
                                                className="cursor-pointer text-gray-200 focus:bg-purple-600 focus:text-white"
                                            >
                                                {plan}
                                            </SelectItem>
                                        ))}

                                        {plans.length > 0 && (
                                            <SelectSeparator className="bg-white/10" />
                                        )}

                                        <SelectItem
                                            value="__custom__"
                                            className="cursor-pointer font-medium text-purple-300 focus:bg-purple-600 focus:text-white"
                                        >
                                            <span className="flex items-center gap-2">
                                                <Plus size={15} />
                                                Add new plan
                                            </span>
                                        </SelectItem>
                                    </SelectContent>
                                </Select>

                                {planChoice === "__custom__" && (
                                    <div className="pt-1">
                                        <Input
                                            className={inputClass}
                                            value={customPlanName}
                                            onChange={(event) =>
                                                setCustomPlanName(event.target.value)
                                            }
                                            placeholder="Enter your new plan name"
                                            autoFocus
                                            required
                                        />
                                    </div>
                                )}
                            </div>

                            {/* Billing cycle and price */}
                            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                                <div className="min-w-0 space-y-2 ">
                                    <Label className={`${labelClass}`}>
                                        Billing Cycle
                                    </Label>

                                    <Select
                                        value={formData.billingCycle}
                                        onValueChange={(value) =>
                                            setFormData((prev) => ({
                                                ...prev,
                                                billingCycle: value,
                                            }))
                                        }
                                    >
                                        <SelectTrigger className={selectClass}>
                                            <SelectValue placeholder="Select cycle" />
                                        </SelectTrigger>

                                        <SelectContent className="z-[100] border border-white/10 bg-[#202039] text-white">
                                            <SelectItem value="MONTHLY">
                                                Monthly
                                            </SelectItem>
                                            <SelectItem value="ANNUAL">
                                                Annual
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="min-w-0">
                                    <Label className={labelClass}>
                                        Price
                                    </Label>

                                    <div className="relative">
                                        <IndianRupee
                                            size={16}
                                            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
                                        />
                                        <Input
                                            className={`${inputClass} pl-11`}
                                            type="number"
                                            name="price"
                                            value={formData.price}
                                            onChange={handleChange}
                                            placeholder="0.00"
                                            min="0.01"
                                            step="0.01"
                                            required
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Start date */}
                            <div className="space-y-2">
                                <Label className={labelClass}>
                                    <span className="flex items-center gap-2">
                                        <CalendarDays size={15} className="text-purple-400" />
                                        Start Date
                                    </span>
                                </Label>

                                <Input
                                    className={inputClass}
                                    name="startDate"
                                    type="date"
                                    value={formData.startDate}
                                    onChange={handleChange}
                                    required
                                />
                            </div>
                        </div>
                    </section>

                    {/* Account manager */}
                    {isAdmin && !isEditing && (
                        <>
                            <div className="border-t border-white/10" />

                            <section className="space-y-4">
                                <div className="flex items-center gap-2">
                                    <User size={17} className="text-purple-400" />
                                    <h3 className="text-sm font-semibold text-white">
                                        Subscription Assignment
                                    </h3>
                                </div>

                                <div className="space-y-2">
                                    <Label className={labelClass}>
                                        Owning Account Manager
                                    </Label>

                                    <Select
                                        value={formData.ownerId}
                                        onValueChange={(value) =>
                                            setFormData((prev) => ({
                                                ...prev,
                                                ownerId: value,
                                            }))
                                        }
                                    >
                                        <SelectTrigger className={selectClass}>
                                            <SelectValue placeholder="Select account manager" />
                                        </SelectTrigger>

                                        <SelectContent className="z-[100] border border-white/10 bg-[#202039] text-white">
                                            {accountManagers.map((manager) => (
                                                <SelectItem
                                                    key={manager.id}
                                                    value={manager.id}
                                                    className="cursor-pointer text-gray-200 focus:bg-purple-600 focus:text-white"
                                                >
                                                    {manager.name} ({manager.email})
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>

                                    {accountManagers.length === 0 && (
                                        <p className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs text-amber-400">
                                            No account managers available. Create an account manager first.
                                        </p>
                                    )}
                                </div>
                            </section>
                        </>
                    )}

                    {isEditing && (
                        <p className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs text-gray-400">
                            Subscription owner cannot be changed while editing.
                        </p>
                    )}

                    {/* Footer */}
                    <div className="flex flex-col-reverse gap-3 border-t border-white/10 pt-5 sm:flex-row sm:justify-end">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                            disabled={saving}
                            className="h-11 rounded-xl border-white/10 bg-transparent px-6 text-gray-300 hover:bg-white/10 hover:text-white"
                        >
                            Cancel
                        </Button>

                        <Button
                            type="submit"
                            disabled={
                                saving ||
                                (isAdmin && !isEditing && accountManagers.length === 0)
                            }
                            className="h-11 rounded-xl bg-purple-600 px-6 font-medium text-white shadow-lg shadow-purple-900/20 transition hover:bg-purple-700 disabled:opacity-50"
                        >
                            {saving
                                ? "Saving..."
                                : isEditing
                                    ? "Save Changes"
                                    : "Create Subscription"}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default SubscriptionForm;
