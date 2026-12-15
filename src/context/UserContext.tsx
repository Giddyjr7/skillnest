import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  clearCredentials,
  getCurrentUser,
  logout as logoutBackend,
  restoreSession,
} from "../services/api";
import type {
  BackendRole,
  CurrentUserResponse,
  GoogleLoginResponse,
} from "../services/apiTypes";

export type AvailabilityStatus = "Available" | "Busy" | "Not Available";
export type PayoutMethod = "Bank Transfer" | "PayPal" | "Wise";
export type AuthStatus =
  "loading" | "authenticated" | "unauthenticated" | "error";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  headline: string;
  bio: string;
  location: string;
  availabilityStatus: AvailabilityStatus;
  role: BackendRole | null;
  payoutMethod: PayoutMethod;
  accountHolder: string;
  iban: string;
  taxCountry: string;
  notifications: {
    emailOrderUpdates: boolean;
    emailNewMessages: boolean;
    emailNewProposals: boolean;
    emailMarketing: boolean;
    pushMilestones: boolean;
    pushMessages: boolean;
  };
  isLoggedIn: boolean;
}

interface UserContextType {
  user: UserProfile;
  authStatus: AuthStatus;
  authError: string | null;
  restore: () => Promise<void>;
  applyBackendSession: (response: GoogleLoginResponse) => Promise<void>;
  refreshCurrentUser: () => Promise<void>;
  logout: () => Promise<void>;
  deactivateAccount: () => void;
  deleteAccount: () => void;
  updateProfile: (fields: Partial<UserProfile>) => void;
  setAvailabilityStatus: (status: AvailabilityStatus) => void;
  updatePayoutInfo: (
    fields: Partial<
      Pick<
        UserProfile,
        "payoutMethod" | "accountHolder" | "iban" | "taxCountry"
      >
    >,
  ) => void;
  updateNotifications: (
    notifications: Partial<UserProfile["notifications"]>,
  ) => void;
}

const EMPTY_USER: UserProfile = {
  id: "",
  name: "",
  email: "",
  phone: "",
  headline: "",
  bio: "",
  location: "",
  availabilityStatus: "Available",
  role: null,
  payoutMethod: "Bank Transfer",
  accountHolder: "",
  iban: "",
  taxCountry: "",
  notifications: {
    emailOrderUpdates: true,
    emailNewMessages: true,
    emailNewProposals: true,
    emailMarketing: false,
    pushMilestones: true,
    pushMessages: true,
  },
  isLoggedIn: false,
};

const UserContext = createContext<UserContextType>({
  user: EMPTY_USER,
  authStatus: "loading",
  authError: null,
  restore: async () => {},
  applyBackendSession: async () => {},
  refreshCurrentUser: async () => {},
  logout: async () => {},
  deactivateAccount: () => {},
  deleteAccount: () => {},
  updateProfile: () => {},
  setAvailabilityStatus: () => {},
  updatePayoutInfo: () => {},
  updateNotifications: () => {},
});

function nameFromCurrentUser(currentUser: CurrentUserResponse): string {
  if (currentUser.profile.displayName?.trim()) {
    return currentUser.profile.displayName.trim();
  }
  const emailName = currentUser.email.split("@")[0]?.replace(/[._-]+/g, " ");
  if (!emailName) return "";
  return emailName
    .split(" ")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function applyCurrentUser(
  previous: UserProfile,
  currentUser: CurrentUserResponse,
): UserProfile {
  return {
    ...previous,
    id: currentUser.id,
    name: nameFromCurrentUser(currentUser),
    email: currentUser.email,
    role: currentUser.role,
    accountHolder: previous.accountHolder || nameFromCurrentUser(currentUser),
    isLoggedIn: currentUser.status === "ACTIVE",
  };
}

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<UserProfile>(EMPTY_USER);
  const [authStatus, setAuthStatus] = useState<AuthStatus>("loading");
  const [authError, setAuthError] = useState<string | null>(null);

  const applyBackendCurrentUser = useCallback(
    (currentUser: CurrentUserResponse) => {
      setUser((previous) => applyCurrentUser(previous, currentUser));
      setAuthStatus("authenticated");
      setAuthError(null);
    },
    [],
  );

  const restore = useCallback(async () => {
    setAuthStatus("loading");
    setAuthError(null);
    try {
      const currentUser = await restoreSession();
      applyBackendCurrentUser(currentUser);
    } catch (error) {
      await clearCredentials();
      if (error instanceof Error && error.name === "SessionExpiredError") {
        setAuthStatus("unauthenticated");
      } else if (error instanceof Error && error.name === "ApiError") {
        setAuthStatus("error");
        setAuthError(
          "Unable to restore the session. Check that the backend is reachable.",
        );
      } else {
        setAuthStatus("unauthenticated");
      }
      setUser(EMPTY_USER);
    }
  }, [applyBackendCurrentUser]);

  useEffect(() => {
    void restore();
  }, [restore]);

  const applyBackendSession = useCallback(
    async (response: GoogleLoginResponse) => {
      const currentUser = await getCurrentUser();
      applyBackendCurrentUser(currentUser);
    },
    [applyBackendCurrentUser],
  );

  const refreshCurrentUser = useCallback(async () => {
    try {
      const currentUser = await getCurrentUser();
      applyBackendCurrentUser(currentUser);
    } catch (error) {
      setAuthStatus("error");
      setAuthError(
        error instanceof Error ? error.message : "Could not load the profile.",
      );
    }
  }, [applyBackendCurrentUser]);

  const logout = useCallback(async () => {
    try {
      await logoutBackend();
    } finally {
      setUser(EMPTY_USER);
      setAuthStatus("unauthenticated");
      setAuthError(null);
    }
  }, []);

  const updateProfile = (fields: Partial<UserProfile>) => {
    setUser((previous) => ({ ...previous, ...fields }));
  };

  const setAvailabilityStatus = (status: AvailabilityStatus) => {
    setUser((previous) => ({ ...previous, availabilityStatus: status }));
  };

  const updatePayoutInfo = (
    fields: Partial<
      Pick<
        UserProfile,
        "payoutMethod" | "accountHolder" | "iban" | "taxCountry"
      >
    >,
  ) => {
    setUser((previous) => ({ ...previous, ...fields }));
  };

  const updateNotifications = (
    notifications: Partial<UserProfile["notifications"]>,
  ) => {
    setUser((previous) => ({
      ...previous,
      notifications: {
        ...previous.notifications,
        ...notifications,
      },
    }));
  };

  const deactivateAccount = () => {
    setUser((previous) => ({ ...previous, isLoggedIn: false }));
  };

  const deleteAccount = () => {
    setUser(EMPTY_USER);
    setAuthStatus("unauthenticated");
  };

  return (
    <UserContext.Provider
      value={{
        user,
        authStatus,
        authError,
        restore,
        applyBackendSession,
        refreshCurrentUser,
        logout,
        deactivateAccount,
        deleteAccount,
        updateProfile,
        setAvailabilityStatus,
        updatePayoutInfo,
        updateNotifications,
      }}
    >
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => useContext(UserContext);
