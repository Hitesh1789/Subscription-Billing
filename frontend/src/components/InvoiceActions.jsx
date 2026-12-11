import { useState } from "react";
import { MoreHorizontal, Eye, Pencil, Send, CheckCircle, Ban } from "lucide-react";
import { toast } from "sonner";
import axiosClient from "@/api/axiosClient";

import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function InvoiceActions({
    invoice,
    isAdmin,
    onEdit,
    onView,
    onRefresh,
}) {
    const [loading, setLoading] = useState(false);

    const runAction = async (endpoint, successMessage, body = {}) => {
        setLoading(true);
        try {
            await axiosClient.patch(`/invoices/${invoice.id}/${endpoint}`, body);
            toast.success(successMessage);
            onRefresh();
        } catch (error) {
            toast.error(
                error.response?.data?.message || "Unable to update invoice."
            );
        } finally {
            setLoading(false);
        }
    };

    const handleVoid = () => {
        const reason = window.prompt("Enter the reason for voiding this invoice:");
        if (reason === null) return;

        if (!reason.trim()) {
            toast.error("Void reason is required.");
            return;
        }

        runAction("void", "Invoice voided successfully.", { reason });
    };

    return (
        <div className="flex justify-end">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        variant="ghost"
                        size="icon"
                        disabled={loading}
                        className="rounded-lg text-gray-400 transition hover:bg-purple-500/15 hover:text-purple-300"
                    >
                        <MoreHorizontal size={19} />
                    </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                    align="end"
                    className="min-w-48 rounded-xl border-white/10 bg-[#202039] text-gray-200 shadow-xl"
                >
                    <DropdownMenuItem
                        onSelect={onView}
                        className="cursor-pointer focus:bg-white/10 focus:text-white"
                    >
                        <Eye className="mr-2 h-4 w-4" />
                        View details
                    </DropdownMenuItem>

                    {invoice.status === "DRAFT" && (
                        <DropdownMenuItem
                            onSelect={onEdit}
                            className="cursor-pointer focus:bg-white/10 focus:text-white"
                        >
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit draft
                        </DropdownMenuItem>
                    )}

                    {isAdmin && invoice.status === "DRAFT" && (
                        <>
                            <DropdownMenuSeparator className="bg-white/10" />
                            <DropdownMenuItem
                                onSelect={() => runAction("issue", "Invoice issued successfully.")}
                                className="cursor-pointer focus:bg-white/10 focus:text-white"
                            >
                                <Send className="mr-2 h-4 w-4" />
                                Issue invoice
                            </DropdownMenuItem>
                        </>
                    )}

                    {isAdmin && invoice.status === "ISSUED" && (
                        <>
                            <DropdownMenuSeparator className="bg-white/10" />
                            <DropdownMenuItem
                                onSelect={() => runAction("pay", "Invoice marked as paid.")}
                                className="cursor-pointer focus:bg-white/10 focus:text-white"
                            >
                                <CheckCircle className="mr-2 h-4 w-4" />
                                Mark as paid
                            </DropdownMenuItem>
                        </>
                    )}

                    {isAdmin && ["DRAFT", "ISSUED"].includes(invoice.status) && (
                        <>
                            <DropdownMenuSeparator className="bg-white/10" />
                            <DropdownMenuItem
                                onSelect={handleVoid}
                                className="cursor-pointer text-rose-400 focus:bg-rose-500/10 focus:text-rose-300"
                            >
                                <Ban className="mr-2 h-4 w-4" />
                                Void invoice
                            </DropdownMenuItem>
                        </>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}