import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import { toast } from "sonner";
import {
    ArrowRight, Eye, EyeOff, UserRound,
    Mail, LockKeyhole, CreditCard
} from "lucide-react";

import axiosClient from "@/api/axiosClient";
import { loginSuccess } from "@/store/authSlice";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function Register() {
    const dispatch = useDispatch();
    const navigate = useNavigate();

    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);

    const [formData, setFormData] = useState({
        name: "",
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
                "/auth/register",
                formData
            );

            dispatch(loginSuccess(response.data.data.user));

            toast.success("Account created successfully!");
            navigate("/dashboard", { replace: true });
        } catch (error) {
            toast.error(
                error.response?.data?.message || "Registration failed."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080B18] px-4 py-10 text-white">
            <div className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-violet-600/20 blur-[120px]" />
            <div className="pointer-events-none absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-blue-600/20 blur-[120px]" />

            <div className="relative w-full max-w-lg">
                <div className="mb-8 text-center">
                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-blue-500 shadow-lg shadow-violet-500/20">
                        <CreditCard className="h-7 w-7" />
                    </div>

                    <h1 className="text-2xl font-bold">
                        BillFlow<span className="text-violet-400">.</span>
                    </h1>
                </div>

                <div className="rounded-3xl border border-white/10 bg-[#111629]/90 p-7 shadow-2xl shadow-black/30 backdrop-blur-2xl sm:p-10">
                    <div className="mb-8">
                        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-violet-400">
                            Get started
                        </p>

                        <h2 className="text-3xl font-bold">
                            Create your account
                        </h2>

                        <p className="mt-2 text-sm text-slate-400">
                            Set up your workspace and manage billing smarter.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-slate-300">
                                Full name
                            </label>

                            <div className="relative">
                                <UserRound className="absolute left-4 top-3.5 h-4 w-4 text-slate-500" />
                                <Input
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    placeholder="Your full name"
                                    autoComplete="name"
                                    required
                                    className="h-12 border-white/10 bg-[#0B1020] pl-11 text-white placeholder:text-slate-600 focus-visible:ring-violet-500"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-slate-300">
                                Email address
                            </label>

                            <div className="relative">
                                <Mail className="absolute left-4 top-3.5 h-4 w-4 text-slate-500" />
                                <Input
                                    type="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    placeholder="you@company.com"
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
                                    value={formData.password}
                                    onChange={handleChange}
                                    placeholder="Create a password"
                                    autoComplete="new-password"
                                    minLength={8}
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

                            <p className="text-xs text-slate-500">
                                Use at least 8 characters.
                            </p>
                        </div>

                        <Button
                            type="submit"
                            disabled={loading}
                            className="h-12 w-full bg-gradient-to-r from-violet-600 to-indigo-600 font-semibold shadow-lg shadow-violet-600/20 hover:from-violet-500 hover:to-indigo-500"
                        >
                            {loading ? "Creating account..." : "Create account"}
                            {!loading && <ArrowRight className="ml-2 h-4 w-4" />}
                        </Button>
                    </form>

                    <p className="mt-7 text-center text-sm text-slate-400">
                        Already have an account?{" "}
                        <Link
                            to="/login"
                            className="font-semibold text-violet-400 hover:text-violet-300"
                        >
                            Sign in
                        </Link>
                    </p>

                    <p className="mt-5 text-center text-xs text-slate-600">
                        Public registration creates an Account Manager account.
                    </p>
                </div>
            </div>
        </main>
    );
}

export default Register;
