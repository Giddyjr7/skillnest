import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { ApiError, getAdminMe, SessionExpiredError } from "../services/api";
import type {
  AdminPermission,
  AdminUserIdentity,
  GoogleLoginResponse,
} from "../services/apiTypes";
import { useUser } from "./UserContext";

export type AdminAuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "forbidden"
  | "error";

interface AdminAuthContextType {
  adminStatus: AdminAuthStatus;
  isAdminLoggedIn: boolean;
  adminUser: AdminUserIdentity | null;
  permissions: AdminPermission[];
  authError: string | null;
  hasPermission: (permission: AdminPermission) => boolean;
  refreshAdminSession: () => Promise<void>;
  applyAdminLogin: (response: GoogleLoginResponse) => Promise<void>;
  logoutAdmin: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextType>({
  adminStatus: "loading",
  isAdminLoggedIn: false,
  adminUser: null,
  permissions: [],
  authError: null,
  hasPermission: () => false,
  refreshAdminSession: async () => {},
  applyAdminLogin: async () => {},
  logoutAdmin: async () => {},
});

export const AdminAuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { authStatus, applyBackendSession, logout } = useUser();
  const [adminStatus, setAdminStatus] = useState<AdminAuthStatus>("loading");
  const [adminUser, setAdminUser] = useState<AdminUserIdentity | null>(null);
  const [permissions, setPermissions] = useState<AdminPermission[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);

  const clearAdminState = useCallback(() => {
    setAdminUser(null);
    setPermissions([]);
  }, []);

  const refreshAdminSession = useCallback(async () => {
    if (authStatus === "loading") {
      setAdminStatus("loading");
      return;
    }

    if (authStatus !== "authenticated") {
      clearAdminState();
      setAuthError(null);
      setAdminStatus("unauthenticated");
      return;
    }

    setAdminStatus("loading");
    setAuthError(null);

    try {
      const response = await getAdminMe();
      setAdminUser(response.user);
      setPermissions(response.permissions);
      setAdminStatus("authenticated");
    } catch (error) {
      clearAdminState();
      if (error instanceof SessionExpiredError) {
        setAuthError(error.message);
        setAdminStatus("unauthenticated");
        return;
      }
      if (error instanceof ApiError) {
        if (error.status === 401) {
          setAuthError("Your session has expired. Please sign in again.");
          setAdminStatus("unauthenticated");
          return;
        }
        if (error.status === 403) {
          setAuthError(
            "Access denied. This account does not have administrative permissions.",
          );
          setAdminStatus("forbidden");
          return;
        }
      }
      setAuthError(
        error instanceof Error
          ? error.message
          : "Unable to verify administrator session.",
      );
      setAdminStatus("error");
    }
  }, [authStatus, clearAdminState]);

  useEffect(() => {
    void refreshAdminSession();
  }, [refreshAdminSession]);

  const applyAdminLogin = useCallback(
    async (response: GoogleLoginResponse) => {
      setAdminStatus("loading");
      setAuthError(null);
      await applyBackendSession(response);
    },
    [applyBackendSession],
  );

  const logoutAdmin = useCallback(async () => {
    clearAdminState();
    setAuthError(null);
    setAdminStatus("unauthenticated");
    await logout();
  }, [clearAdminState, logout]);

  const hasPermission = useCallback(
    (permission: AdminPermission) =>
      adminStatus === "authenticated" && permissions.includes(permission),
    [adminStatus, permissions],
  );

  return (
    <AdminAuthContext.Provider
      value={{
        adminStatus,
        isAdminLoggedIn: adminStatus === "authenticated",
        adminUser,
        permissions,
        authError,
        hasPermission,
        refreshAdminSession,
        applyAdminLogin,
        logoutAdmin,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
};

export const useAdminAuth = () => useContext(AdminAuthContext);
