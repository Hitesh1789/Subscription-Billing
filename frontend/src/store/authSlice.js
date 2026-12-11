import { createSlice } from "@reduxjs/toolkit";

const initialState = {
    user: null,
    isAuthenticated: false,
    initialized: false,
};

const authSlice = createSlice({
    name: "auth",
    initialState,

    reducers: {
        loginSuccess: (state, action) => {
            state.user = action.payload;
            state.isAuthenticated = true;
            state.initialized = true;
        },

        logout: (state) => {
            state.user = null;
            state.isAuthenticated = false;
            state.initialized = true;
        },

        authCheckFailed: (state) => {
            state.user = null;
            state.isAuthenticated = false;
            state.initialized = true;
        },
    },
});

export const {
    loginSuccess,
    logout,
    authCheckFailed,
} = authSlice.actions;

export default authSlice.reducer;
