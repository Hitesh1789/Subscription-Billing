import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { toast } from "sonner";
import {
    ArrowRight, Eye, EyeOff, LockKeyhole, Mail,
    CreditCard, ShieldCheck, ChartNoAxesCombined
} from "lucide-react";

import axiosClient from "@/api/axiosClient";
import { loginSuccess } from "@/store/authSlice";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function Login() {
    const dispatch = useDispatch();
    const navigate = useNavigate();

    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        email: "",
        password: "",
    });

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value,
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            setLoading(true);

            const response = await axiosClient.post(
                "/auth/login",
                formData
            );

            dispatch(loginSuccess(response.data.data.user));
            toast.success("Welcome back!");
            navigate("/dashboard", { replace: true });
        } catch (error) {
            toast.error(
                error.response?.data?.message || "Login failed."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="relative min-h-screen overflow-hidden bg-[#080B18] text-white">
            <div className="pointer-events-none absolute -left-40 -top-40 h-[500px] w-[500px] rounded-full bg-violet-600/20 blur-[130px]" />
            <div className="pointer-events-none absolute -bottom-40 right-0 h-[500px] w-[500px] rounded-full bg-blue-600/20 blur-[130px]" />

            <div className="relative mx-auto grid min-h-screen max-w-[1400px] items-center gap-12 px-6 py-10 lg:grid-cols-2 lg:px-16">
                {/* Left branding section */}
                <section className="hidden lg:block">
                    <div className="mb-16 flex items-center gap-3">
                        <div className="rounded-xl bg-gradient-to-br from-violet-500 to-blue-500 p-3 shadow-lg shadow-violet-500/20">
                            <CreditCard className="h-7 w-7" />
                        </div>
                        <span className="text-2xl font-bold tracking-tight">
                            BillFlow<span className="text-violet-400">.</span>
                        </span>
                    </div>

                    <div className="max-w-xl">
                        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-400/10 px-4 py-2 text-sm text-violet-300">
                            <span className="h-2 w-2 rounded-full bg-violet-400" />
                            Smarter subscription management
                        </div>

                        <h1 className="text-5xl font-bold leading-[1.15] tracking-tight xl:text-6xl">
                            Your billing.
                            <br />
                            <span className="bg-gradient-to-r from-violet-400 via-indigo-400 to-blue-400 bg-clip-text text-transparent">
                                Under control.
                            </span>
                        </h1>

                        <p className="mt-7 max-w-lg text-lg leading-8 text-slate-400">
                            Manage subscriptions, automate invoices and
                            stay on top of every payment — all from one
                            intelligent workspace.
                        </p>
                    </div>

                    <div className="mt-14 grid max-w-xl grid-cols-2 gap-4">
                        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl">
                            <ChartNoAxesCombined className="mb-4 h-6 w-6 text-violet-400" />
                            <p className="font-semibold">Clear insights</p>
                            <p className="mt-1 text-sm text-slate-500">
                                Understand your revenue at a glance.
                            </p>
                        </div>

                        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl">
                            <ShieldCheck className="mb-4 h-6 w-6 text-blue-400" />
                            <p className="font-semibold">Secure access</p>
                            <p className="mt-1 text-sm text-slate-500">
                                Role-based access for your team.
                            </p>
                        </div>
                    </div>

                    <p className="mt-16 text-xs tracking-wide text-slate-600">
                        SUBSCRIPTION BILLING MANAGEMENT PLATFORM
                    </p>
                </section>

                {/* Login form */}
                <section className="mx-auto w-full max-w-md">
                    <div className="mb-10 text-center lg:hidden">
                        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-blue-500">
                            <CreditCard className="h-7 w-7" />
                        </div>
                        <h1 className="text-2xl font-bold">
                            BillFlow<span className="text-violet-400">.</span>
                        </h1>
                    </div>

                    <div className="rounded-3xl border border-white/10 bg-[#111629]/90 p-7 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-10">
                        <div className="mb-8">
                            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-violet-400">
                                Welcome back
                            </p>
                            <h2 className="text-3xl font-bold tracking-tight">
                                Sign in to BillFlow
                            </h2>
                            <p className="mt-2 text-sm text-slate-400">
                                Enter your details to access your workspace.
                            </p>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-5">
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-slate-300">
                                    Email address
                                </label>

                                <div className="relative">
                                    <Mail className="absolute left-4 top-3.5 h-4 w-4 text-slate-500" />
                                    <Input
                                        type="email"
                                        name="email"
                                        placeholder="you@company.com"
                                        value={formData.email}
                                        onChange={handleChange}
                                        autoComplete="email"
                                        required
                                        className="h-12 border-white/10 bg-[#0B1020] pl-11 text-white placeholder:text-slate-600 focus-visible:ring-violet-500"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label className="text-sm font-medium text-slate-300">
                                    Password
                                </label>

                                <div className="relative">
                                    <LockKeyhole className="absolute left-4 top-3.5 h-4 w-4 text-slate-500" />
                                    <Input
                                        type={showPassword ? "text" : "password"}
                                        name="password"
                                        placeholder="Enter your password"
                                        value={formData.password}
                                        onChange={handleChange}
                                        autoComplete="current-password"
                                        required
                                        className="h-12 border-white/10 bg-[#0B1020] pl-11 pr-12 text-white placeholder:text-slate-600 focus-visible:ring-violet-500"
                                    />

                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-4 top-3.5 text-slate-500 hover:text-white"
                                    >
                                        {showPassword
                                            ? <EyeOff className="h-4 w-4" />
                                            : <Eye className="h-4 w-4" />}
                                    </button>
                                </div>
                            </div>

                            <Button
                                type="submit"
                                disabled={loading}
                                className="h-12 w-full bg-gradient-to-r from-violet-600 to-indigo-600 text-base font-semibold shadow-lg shadow-violet-600/20 hover:from-violet-500 hover:to-indigo-500"
                            >
                                {loading ? "Signing in..." : "Sign in to workspace"}
                                {!loading && <ArrowRight className="ml-2 h-4 w-4" />}
                            </Button>
                        </form>

                        <div className="my-7 flex items-center gap-4">
                            <div className="h-px flex-1 bg-white/10" />
                            <span className="text-xs text-slate-600">NEW TO BILLFLOW?</span>
                            <div className="h-px flex-1 bg-white/10" />
                        </div>

                        <Link to="/register">
                            <Button
                                variant="outline"
                                className="h-12 w-full border-white/10 bg-transparent text-slate-200 hover:bg-white/5 hover:text-white"
                            >
                                Create an account
                            </Button>
                        </Link>
                    </div>

                    <p className="mt-7 text-center text-xs text-slate-600">
                        Secure subscription billing management.
                    </p>
                </section>
            </div>
        </main>
    );
}

export default Login;
