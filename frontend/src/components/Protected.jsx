
import { useSelector } from "react-redux";
import { Navigate, Outlet } from "react-router-dom";

function Protected() {
    const { isAuthenticated, initialized } = useSelector(
        (state) => state.auth
    );

    if (!initialized) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <p>Checking authentication...</p>
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    return <Outlet />;
}

export default Protected;
