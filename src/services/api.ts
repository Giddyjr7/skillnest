import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import type {
  BrowseJobsQuery,
  BrowseJobsResponse,
  CurrentUserResponse,
  GoogleLoginRequest,
  GoogleLoginResponse,
  GoogleNonceResponse,
  RefreshSessionResponse,
  SessionSummary,
} from "./apiTypes";

const REFRESH_TOKEN_KEY = "skillnest.refreshToken";
const REFRESH_EXPIRY_KEY = "skillnest.refreshExpiresAt";
const REQUEST_TIMEOUT_MS = 15000;

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public path?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export class SessionExpiredError extends Error {
  constructor() {
    super("Your session has expired. Please sign in again.");
    this.name = "SessionExpiredError";
  }
}

function defaultApiBaseUrl(): string {
  if (Platform.OS === "android") return "http://10.0.2.2:3000/v1";
  if (Platform.OS === "ios") return "http://127.0.0.1:3000/v1";
  return "http://127.0.0.1:3000/v1";
}

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_BASE_URL || defaultApiBaseUrl()
).replace(/\/$/, "");

let accessToken: string | null = null;
let refreshPromise: Promise<RefreshSessionResponse> | null = null;
let webRefreshToken: string | null = null;
let webRefreshExpiry: string | null = null;
let accessRefreshTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleAccessRefresh(expiresInSeconds: number): void {
  if (accessRefreshTimer) clearTimeout(accessRefreshTimer);
  const delay = Math.max(expiresInSeconds - 60, 30) * 1000;
  accessRefreshTimer = setTimeout(() => {
    void refreshSession();
  }, delay);
}

function clearAccessRefreshTimer(): void {
  if (accessRefreshTimer) {
    clearTimeout(accessRefreshTimer);
    accessRefreshTimer = null;
  }
}

async function getRefreshToken(): Promise<string | null> {
  if (Platform.OS === "web") return webRefreshToken;
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

async function getRefreshExpiry(): Promise<string | null> {
  if (Platform.OS === "web") return webRefreshExpiry;
  return SecureStore.getItemAsync(REFRESH_EXPIRY_KEY);
}

async function setRefreshCredentials(
  refreshToken: string,
  refreshExpiresAt: string,
): Promise<void> {
  if (Platform.OS === "web") {
    webRefreshToken = refreshToken;
    webRefreshExpiry = refreshExpiresAt;
    return;
  }
  await Promise.all([
    SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken),
    SecureStore.setItemAsync(REFRESH_EXPIRY_KEY, refreshExpiresAt),
  ]);
}

async function deleteRefreshCredentials(): Promise<void> {
  if (Platform.OS === "web") {
    webRefreshToken = null;
    webRefreshExpiry = null;
    return;
  }
  await Promise.all([
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_EXPIRY_KEY),
  ]);
}

async function readJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
}

function errorMessage(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "message" in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string") return message;
    if (
      Array.isArray(message) &&
      message.every((item) => typeof item === "string")
    ) {
      return message.join(" ");
    }
  }
  return fallback;
}

export async function request<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "DELETE";
    body?: unknown;
    authenticated?: boolean;
    retryOnUnauthorized?: boolean;
  } = {},
): Promise<T> {
  const execute = async (): Promise<{ response: Response; body: unknown }> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const headers: Record<string, string> = {
        Accept: "application/json",
      };
      if (options.body !== undefined) {
        headers["Content-Type"] = "application/json";
      }
      if (options.authenticated && accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }

      const response = await fetch(`${API_BASE_URL}${path}`, {
        method: options.method ?? "GET",
        headers,
        body:
          options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal,
      });
      const body = await readJson<unknown>(response);
      return { response, body };
    } finally {
      clearTimeout(timeout);
    }
  };

  let result: { response: Response; body: unknown };
  try {
    result = await execute();
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError(0, "The request timed out.");
    }
    throw new ApiError(0, "Unable to reach the Skillnest server.");
  }

  if (
    result.response.status === 401 &&
    options.authenticated &&
    options.retryOnUnauthorized !== false &&
    accessToken
  ) {
    await refreshSession();
    result = await execute();
  }

  if (!result.response.ok) {
    throw new ApiError(
      result.response.status,
      errorMessage(result.body, "The request could not be completed"),
      path,
    );
  }

  return result.body as T;
}

export async function issueGoogleNonce(): Promise<GoogleNonceResponse> {
  return request<GoogleNonceResponse>("/auth/google/nonce", {
    method: "POST",
  });
}

export async function googleSignIn(
  input: GoogleLoginRequest,
): Promise<GoogleLoginResponse> {
  const response = await request<GoogleLoginResponse>("/auth/google", {
    method: "POST",
    body: input,
  });
  accessToken = response.session.accessToken;
  await setRefreshCredentials(
    response.session.refreshToken,
    response.session.refreshExpiresAt,
  );
  scheduleAccessRefresh(response.session.expiresIn);
  return response;
}

export async function refreshSession(): Promise<RefreshSessionResponse> {
  if (refreshPromise) return refreshPromise;

  const operation = (async () => {
    try {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) {
        throw new SessionExpiredError();
      }

      const expiry = await getRefreshExpiry();
      if (expiry && new Date(expiry).getTime() <= Date.now()) {
        await clearCredentials();
        throw new SessionExpiredError();
      }

      const response = await request<RefreshSessionResponse>("/auth/refresh", {
        method: "POST",
        body: { refreshToken },
        retryOnUnauthorized: false,
      });
      accessToken = response.accessToken;
      await setRefreshCredentials(
        response.refreshToken,
        response.refreshExpiresAt,
      );
      const accessExpiresAt = new Date(response.accessExpiresAt).getTime();
      scheduleAccessRefresh(
        Math.max(30, Math.floor((accessExpiresAt - Date.now()) / 1000)),
      );
      return response;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await clearCredentials();
        throw new SessionExpiredError();
      }
      if (error instanceof SessionExpiredError) {
        throw error;
      }
      throw error;
    } finally {
      refreshPromise = null;
    }
  })();

  refreshPromise = operation;
  return operation;
}

export async function restoreSession(): Promise<CurrentUserResponse> {
  await refreshSession();
  return getCurrentUser();
}

export async function getCurrentUser(): Promise<CurrentUserResponse> {
  return request<CurrentUserResponse>("/users/me", {
    authenticated: true,
  });
}

export async function browseJobs(
  query: BrowseJobsQuery = {},
): Promise<BrowseJobsResponse> {
  const params = new URLSearchParams();
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.pageSize !== undefined)
    params.set("pageSize", String(query.pageSize));
  if (query.category) params.set("category", query.category);
  if (query.requiredSkills?.length)
    params.set("requiredSkills", query.requiredSkills.join(","));
  if (query.budgetMin) params.set("budgetMin", query.budgetMin);
  if (query.budgetMax) params.set("budgetMax", query.budgetMax);
  if (query.remotePreference)
    params.set("remotePreference", query.remotePreference);
  if (query.location) params.set("location", query.location);

  const search = params.toString();
  return request<BrowseJobsResponse>(
    `/jobs${search ? `?${search}` : ""}`,
    { authenticated: true },
  );
}

export async function logout(): Promise<void> {
  try {
    await request<{ status: "ok" }>("/auth/logout", {
      method: "POST",
      authenticated: true,
      retryOnUnauthorized: false,
    });
  } finally {
    await clearCredentials();
  }
}

export async function listSessions(): Promise<SessionSummary[]> {
  return request<SessionSummary[]>("/auth/sessions", { authenticated: true });
}

export async function revokeSession(sessionId: string): Promise<void> {
  await request<void>(`/auth/sessions/${encodeURIComponent(sessionId)}`, {
    method: "DELETE",
    authenticated: true,
  });
}

export async function revokeAllSessions(): Promise<{ revokedCount: number }> {
  return request<{ revokedCount: number }>("/auth/sessions", {
    method: "DELETE",
    authenticated: true,
  });
}

export async function clearCredentials(): Promise<void> {
  accessToken = null;
  clearAccessRefreshTimer();
  await deleteRefreshCredentials();
}
