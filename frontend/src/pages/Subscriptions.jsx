import { useEffect, useMemo, useState } from "react";
import {
    Plus,
    Search,
    RefreshCw,
    Pencil,
    Archive,
    RotateCcw,
    Users,
} from "lucide-react";
import { toast } from "sonner";
import { useSelector } from "react-redux";
import axiosClient from "@/api/axiosClient";
import SubscriptionForm from "@/components/SubscriptionForm";

function Subscriptions() {
    const user = useSelector((state) => state.auth.user);
    const isAdmin = user?.role === "BILLING_ADMIN";

    const [subscriptions, setSubscriptions] = useState([]);
    const [accountManagers, setAccountManagers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [search, setSearch] = useState("");
    const [includeArchived, setIncludeArchived] = useState(false);

    const [formOpen, setFormOpen] = useState(false);
    const [selectedSubscription, setSelectedSubscription] = useState(null);

    const fetchSubscriptions = async () => {
        try {
            setLoading(true);

            const response = await axiosClient.get("/subscriptions", {
                params: { includeArchived },
            });

            const data = response.data?.data;

            setSubscriptions(
                Array.isArray(data)
                    ? data
                    : data?.subscriptions || []
            );
        } catch (error) {
            toast.error(
                error.response?.data?.message || "Unable to load subscriptions."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchSubscriptions();
    }, [includeArchived]);

    // Admins need the account manager list for the owner dropdown.
    useEffect(() => {
        if (!isAdmin) return;

        const fetchAccountManagers = async () => {
            try {
                const response = await axiosClient.get(
                    "/subscriptions/account-managers"
                );

                setAccountManagers(
                    response.data?.data?.accountManagers || []
                );
            } catch (error) {
                toast.error(
                    error.response?.data?.message ||
                    "Unable to load account managers."
                );
            }
        };

        fetchAccountManagers();
    }, [isAdmin]);

    // Plan names are taken from existing subscriptions.
    // No separate Plans table or API is required.
    const plans = useMemo(() => {
        return [
            ...new Set(
                subscriptions
                    .map((subscription) => subscription.planName)
                    .filter(Boolean)
            ),
        ].sort((a, b) => a.localeCompare(b));
    }, [subscriptions]);

    const filteredSubscriptions = useMemo(() => {
        const searchValue = search.toLowerCase().trim();

        if (!searchValue) return subscriptions;

        return subscriptions.filter((subscription) => {
            return [
                subscription.customerName,
                subscription.billingEmail,
                subscription.planName,
            ].some((value) =>
                value?.toLowerCase().includes(searchValue)
            );
        });
    }, [subscriptions, search]);

    const openCreateForm = () => {
        setSelectedSubscription(null);
        setFormOpen(true);
    };

    const openEditForm = (subscription) => {
        setSelectedSubscription(subscription);
        setFormOpen(true);
    };

    const handleFormSubmit = async (formData) => {
        try {
            setSaving(true);

            if (selectedSubscription) {
                await axiosClient.patch(
                    `/subscriptions/${selectedSubscription.id}`,
                    formData
                );

                toast.success("Subscription updated successfully.");
            } else {
                await axiosClient.post("/subscriptions", formData);

                toast.success("Subscription created successfully.");
            }

            setFormOpen(false);
            setSelectedSubscription(null);

            await fetchSubscriptions();
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                "Unable to save subscription."
            );
        } finally {
            setSaving(false);
        }
    };

    const handleArchive = async (subscriptionId) => {
        const confirmed = window.confirm(
            "Are you sure you want to archive this subscription?"
        );

        if (!confirmed) return;

        try {
            await axiosClient.patch(
                `/subscriptions/${subscriptionId}/archive`
            );

            toast.success("Subscription archived successfully.");
            await fetchSubscriptions();
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                "Unable to archive subscription."
            );
        }
    };

    const handleRestore = async (subscriptionId) => {
        try {
            await axiosClient.patch(
                `/subscriptions/${subscriptionId}/restore`
            );

            toast.success("Subscription restored successfully.");
            await fetchSubscriptions();
        } catch (error) {
            toast.error(
                error.response?.data?.message ||
                "Unable to restore subscription."
            );
        }
    };

    return (
        <div className="min-h-screen bg-[#0d0d1b] p-4 text-white sm:p-6 lg:p-8">
            <div className="mx-auto max-w-7xl space-y-7">
                {/* Page heading */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="text-3xl font-bold">Subscriptions</h1>
                        <p className="mt-2 text-gray-400">
                            Manage customer subscriptions and billing plans.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-3">
                        <button
                            type="button"
                            onClick={fetchSubscriptions}
                            className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm transition hover:bg-white/10"
                        >
                            <RefreshCw size={16} />
                            Refresh
                        </button>

                        <button
                            type="button"
                            onClick={openCreateForm}
                            className="flex items-center gap-2 rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-medium transition hover:bg-purple-700"
                        >
                            <Plus size={17} />
                            Create Subscription
                        </button>
                    </div>
                </div>

                {/* Search and archive filter */}
                <div className="flex flex-col gap-4 rounded-xl border border-white/10 bg-[#151528] p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="relative w-full sm:max-w-md">
                        <Search
                            size={18}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
                        />

                        <input
                            type="text"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search customer, email or plan..."
                            className="w-full rounded-lg border border-white/10 bg-[#202039] py-3 pl-10 pr-4 text-sm text-white outline-none placeholder:text-gray-500 focus:border-purple-500"
                        />
                    </div>

                    {isAdmin && (
                        <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-300">
                            <input
                                type="checkbox"
                                checked={includeArchived}
                                onChange={(event) =>
                                    setIncludeArchived(event.target.checked)
                                }
                                className="h-4 w-4 accent-purple-600"
                            />
                            Show archived subscriptions
                        </label>
                    )}
                </div>

                {/* Subscription list */}
                <div className="overflow-hidden rounded-xl border border-white/10 bg-[#151528]">
                    <div className="border-b border-white/10 px-5 py-4">
                        <h2 className="font-semibold">All Subscriptions</h2>
                        <p className="mt-1 text-sm text-gray-400">
                            {filteredSubscriptions.length} subscription(s) found
                        </p>
                    </div>

                    {loading ? (
                        <div className="p-12 text-center text-gray-400">
                            Loading subscriptions...
                        </div>
                    ) : filteredSubscriptions.length === 0 ? (
                        <div className="p-12 text-center">
                            <Users
                                size={35}
                                className="mx-auto mb-3 text-gray-500"
                            />
                            <p className="font-medium text-gray-200">
                                No subscriptions found
                            </p>
                            <p className="mt-1 text-sm text-gray-500">
                                Create a subscription or change your search.
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[850px] text-left text-sm">
                                <thead className="bg-white/5 text-gray-400">
                                    <tr>
                                        <th className="px-5 py-4 font-medium">Customer</th>
                                        <th className="px-5 py-4 font-medium">Plan</th>
                                        <th className="px-5 py-4 font-medium">Cycle</th>
                                        <th className="px-5 py-4 font-medium">Price</th>
                                        <th className="px-5 py-4 font-medium">Owner</th>
                                        <th className="px-5 py-4 font-medium">Status</th>
                                        <th className="px-5 py-4 text-right font-medium">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-white/5">
                                    {filteredSubscriptions.map((subscription) => {
                                        const archived = Boolean(subscription.archivedAt);

                                        return (
                                            <tr
                                                key={subscription.id}
                                                className="transition hover:bg-white/[0.03]"
                                            >
                                                <td className="px-5 py-4">
                                                    <p className="font-medium text-white">
                                                        {subscription.customerName}
                                                    </p>
                                                    <p className="mt-1 text-xs text-gray-500">
                                                        {subscription.billingEmail}
                                                    </p>
                                                </td>

                                                <td className="px-5 py-4 text-gray-300">
                                                    {subscription.planName}
                                                </td>

                                                <td className="px-5 py-4 text-gray-300">
                                                    {subscription.billingCycle}
                                                </td>

                                                <td className="px-5 py-4 text-gray-300">
                                                    {Number(subscription.price).toFixed(2)}
                                                </td>

                                                <td className="px-5 py-4 text-gray-300">
                                                    {subscription.owner?.name || "—"}
                                                </td>

                                                <td className="px-5 py-4">
                                                    <span
                                                        className={`rounded-full px-3 py-1 text-xs ${archived
                                                                ? "bg-gray-500/15 text-gray-400"
                                                                : "bg-emerald-500/15 text-emerald-400"
                                                            }`}
                                                    >
                                                        {archived ? "Archived" : "Active"}
                                                    </span>
                                                </td>

                                                <td className="px-5 py-4">
                                                    <div className="flex justify-end gap-2">
                                                        {!archived && (
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    openEditForm(subscription)
                                                                }
                                                                title="Edit subscription"
                                                                className="rounded-lg p-2 text-gray-400 transition hover:bg-purple-500/15 hover:text-purple-400"
                                                            >
                                                                <Pencil size={17} />
                                                            </button>
                                                        )}

                                                        {isAdmin &&
                                                            (archived ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleRestore(subscription.id)
                                                                    }
                                                                    title="Restore subscription"
                                                                    className="rounded-lg p-2 text-gray-400 transition hover:bg-emerald-500/15 hover:text-emerald-400"
                                                                >
                                                                    <RotateCcw size={17} />
                                                                </button>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleArchive(subscription.id)
                                                                    }
                                                                    title="Archive subscription"
                                                                    className="rounded-lg p-2 text-gray-400 transition hover:bg-red-500/15 hover:text-red-400"
                                                                >
                                                                    <Archive size={17} />
                                                                </button>
                                                            ))}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            <SubscriptionForm
                open={formOpen}
                onClose={() => {
                    setFormOpen(false);
                    setSelectedSubscription(null);
                }}
                onSubmit={handleFormSubmit}
                user={user}
                subscription={selectedSubscription}
                saving={saving}
                plans={plans}
                accountManagers={accountManagers}
            />
        </div>
    );
}

export default Subscriptions;
