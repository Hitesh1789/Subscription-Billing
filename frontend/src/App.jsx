import { useEffect } from "react";
import {
    Routes,
    Route,
    Navigate,
    Outlet,
} from "react-router-dom";
import { useDispatch } from "react-redux";

import axiosClient from "@/api/axiosClient";
import {
    loginSuccess,
    authCheckFailed,
} from "@/store/authSlice";

import Protected from "@/components/Protected";
import PublicRoute from "@/components/PublicRoute";
import TopNavigation from "@/components/TopNavigation";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import Dashboard from "@/pages/Dashboard";
import Subscriptions from "@/pages/Subscriptions";
import Invoices from "@/pages/Invoices";
import Alerts from "@/pages/Alerts";

function AppLayout() {
    return (
        <>
            <TopNavigation />
            <Outlet />
        </>
    );
}

function App() {
    const dispatch = useDispatch();

    useEffect(() => {
        const checkAuth = async () => {
            try {
                const response = await axiosClient.get("/auth/me");
                dispatch(loginSuccess(response.data.data.user));
            } catch {
                dispatch(authCheckFailed());
            }
        };

        checkAuth();
    }, [dispatch]);

    return (
        <Routes>
            <Route element={<PublicRoute />}>
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
            </Route>

            <Route element={<Protected />}>
                <Route element={<AppLayout />}>
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/subscriptions" element={<Subscriptions />} />
                    <Route path="/invoices" element={<Invoices />} />
                    <Route path="/alerts" element={<Alerts />} />
                </Route>
            </Route>

            <Route
                path="/"
                element={<Navigate to="/dashboard" replace />}
            />

            <Route
                path="*"
                element={<Navigate to="/" replace />}
            />
        </Routes>
    );
}

export default App;
