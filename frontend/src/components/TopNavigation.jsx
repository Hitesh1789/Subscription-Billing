
import { useCallback, useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { LayoutDashboard, CreditCard, FileText, Bell, LogOut } from "lucide-react";
import { toast } from "sonner";

import axiosClient from "@/api/axiosClient";
import { logout } from "@/store/authSlice";

function TopNavigation() {
    const user = useSelector((state) => state.auth.user);
    const dispatch = useDispatch();
    const navigate = useNavigate();

    const [alertCount, setAlertCount] = useState(0);

    const fetchAlertCount = useCallback(async () => {
        try {
            const response = await axiosClient.get("/alerts");
            setAlertCount(response.data.data.count || 0);
        } catch (error) {
            console.error("Unable to fetch overdue alerts:", error);
        }
    }, []);

    useEffect(() => {
        fetchAlertCount();

        // Refresh alert count every 5 seconds.
        const interval = setInterval(fetchAlertCount, 5000);

        return () => clearInterval(interval);
    }, [fetchAlertCount]);

    const handleLogout = async () => {
        try {
            await axiosClient.post("/auth/logout");
        } catch (error) {
            console.error("Logout request failed:", error);
        } finally {
            dispatch(logout());
            navigate("/login");
            toast.success("Logged out successfully");
        }
    };

    const links = [
        { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { to: "/subscriptions", label: "Subscriptions", icon: CreditCard },
        { to: "/invoices", label: "Invoices", icon: FileText },
        { to: "/alerts", label: "Alerts", icon: Bell },
    ];

    return (
        <header className="border-b border-white/10 bg-[#111827]">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">

                <div className="text-xl font-bold text-white">
                    BillFlow
                </div>

                <nav className="flex flex-wrap items-center gap-2">
                    {links.map(({ to, label, icon: Icon }) => (
                        <NavLink
                            key={to}
                            to={to}
                            className={({ isActive }) =>
                                `relative flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${isActive
                                    ? "bg-purple-600 text-white"
                                    : "text-gray-300 hover:bg-white/10"
                                }`
                            }
                        >
                            <Icon size={17} />
                            {label}

                            {to === "/alerts" && alertCount > 0 && (
                                <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white">
                                    {alertCount}
                                </span>
                            )}
                        </NavLink>
                    ))}
                </nav>

                <div className="flex items-center gap-3">
                    <div className="text-right">
                        <p className="text-sm font-medium text-white">
                            {user?.name}
                        </p>
                        <p className="text-xs text-gray-400">
                            {user?.role?.replace("_", " ")}
                        </p>
                    </div>

                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm text-gray-300 hover:bg-white/10"
                    >
                        <LogOut size={16} />
                        Logout
                    </button>
                </div>
            </div>
        </header>
    );
}

export default TopNavigation;
