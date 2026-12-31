import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import type {
  BrowseJobsQuery,
  BrowseJobsResponse,
  BackendJob,
  BackendNotification,
  BackendOrder,
  BackendProposal,
  CurrentUserResponse,
  GoogleLoginRequest,
  GoogleLoginResponse,
  GoogleNonceResponse,
  JobStatus,
  OrderStatus,
  Paginated,
  ProposalStatus,
  BackendReview,
  BackendReputation,
  EscrowOperationResponse,
  FinancialTransactionItem,
  OrderEscrowResponse,
  RefreshSessionResponse,
  SessionSummary,
  SimulatePaymentResponse,
  SimulatedPaymentSummary,
  SimulationOutcome,
} from "./apiTypes";

// Temporary web-only storage: XSS can steal these tokens. Production should evaluate
// HttpOnly cookies with CSRF protections.
const WEB_REFRESH_SESSION_KEY = "skillnest.refreshSession";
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

function getWebSessionStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function clearWebRefreshSession(storage: Storage): void {
  try {
    storage.removeItem(WEB_REFRESH_SESSION_KEY);
  } catch {
    // Storage can be unavailable in restricted browser contexts.
  }
}

async function getRefreshCredentials(): Promise<{
  refreshToken: string | null;
  refreshExpiresAt: string | null;
}> {
  if (Platform.OS === "web") {
    const memoryCredentials = {
      refreshToken: webRefreshToken,
      refreshExpiresAt: webRefreshExpiry,
    };
    const storage = getWebSessionStorage();
    if (!storage) return memoryCredentials;

    let serialized: string | null;
    try {
      serialized = storage.getItem(WEB_REFRESH_SESSION_KEY);
    } catch {
      return memoryCredentials;
    }

    if (!serialized) return memoryCredentials;

    try {
      const credentials: unknown = JSON.parse(serialized);
      if (
        credentials &&
        typeof credentials === "object" &&
        "refreshToken" in credentials &&
        typeof credentials.refreshToken === "string" &&
        "refreshExpiresAt" in credentials &&
        typeof credentials.refreshExpiresAt === "string"
      ) {
        webRefreshToken = credentials.refreshToken;
        webRefreshExpiry = credentials.refreshExpiresAt;
        return {
          refreshToken: credentials.refreshToken,
          refreshExpiresAt: credentials.refreshExpiresAt,
        };
      }
    } catch {
      // Remove malformed stored session below.
    }

    webRefreshToken = null;
    webRefreshExpiry = null;
    clearWebRefreshSession(storage);
    return { refreshToken: null, refreshExpiresAt: null };
  }

  const [refreshToken, refreshExpiresAt] = await Promise.all([
    SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
    SecureStore.getItemAsync(REFRESH_EXPIRY_KEY),
  ]);
  return { refreshToken, refreshExpiresAt };
}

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

async function setRefreshCredentials(
  refreshToken: string,
  refreshExpiresAt: string,
): Promise<void> {
  if (Platform.OS === "web") {
    webRefreshToken = refreshToken;
    webRefreshExpiry = refreshExpiresAt;
    const storage = getWebSessionStorage();
    if (storage) {
      try {
        storage.setItem(
          WEB_REFRESH_SESSION_KEY,
          JSON.stringify({ refreshToken, refreshExpiresAt }),
        );
      } catch {
        // Keep the current tab functional if browser storage is restricted.
        clearWebRefreshSession(storage);
      }
    }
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
    const storage = getWebSessionStorage();
    if (storage) clearWebRefreshSession(storage);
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
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
    headers?: Record<string, string>;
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
        ...options.headers,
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
      const { refreshToken, refreshExpiresAt } =
        await getRefreshCredentials();
      if (!refreshToken) {
        throw new SessionExpiredError();
      }

      const expiryTime = refreshExpiresAt
        ? new Date(refreshExpiresAt).getTime()
        : null;
      if (
        expiryTime !== null &&
        (!Number.isFinite(expiryTime) || expiryTime <= Date.now())
      ) {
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

export async function getAdminMe(): Promise<
  import("./apiTypes").AdminMeResponse
> {
  return request<import("./apiTypes").AdminMeResponse>("/admin/me", {
    authenticated: true,
  });
}

export async function getAdminUsers(params: {
  page?: number;
  limit?: number;
  search?: string;
  role?: string;
  status?: string;
}): Promise<import("./apiTypes").AdminUsersResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.role && params.role !== "ALL") qs.set("role", params.role);
  if (params.status && params.status !== "ALL") qs.set("status", params.status);
  const query = qs.toString();
  return request<import("./apiTypes").AdminUsersResponse>(
    `/admin/users${query ? `?${query}` : ""}`,
    { authenticated: true },
  );
}

export async function getAdminUserDetails(
  userId: string,
): Promise<import("./apiTypes").AdminUserDetailsResponse> {
  return request<import("./apiTypes").AdminUserDetailsResponse>(
    `/admin/users/${userId}`,
    { authenticated: true },
  );
}

export async function changeAdminUserStatus(
  userId: string,
  status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED",
  reason: string,
): Promise<{ updated: boolean; userId: string; status: string }> {
  return request<{ updated: boolean; userId: string; status: string }>(
    `/admin/users/${userId}/status`,
    {
      method: "PATCH",
      authenticated: true,
      body: { status, reason },
    },
  );
}

export async function getAdminAnalyticsOverview(): Promise<
  import("./apiTypes").AdminAnalyticsOverviewResponse
> {
  return request<import("./apiTypes").AdminAnalyticsOverviewResponse>(
    "/admin/analytics/overview",
    { authenticated: true },
  );
}

export async function getAdminAuditLogs(params: {
  page?: number;
  limit?: number;
}): Promise<import("./apiTypes").AdminAuditLogsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return request<import("./apiTypes").AdminAuditLogsResponse>(
    `/admin/audit-logs${query ? `?${query}` : ""}`,
    { authenticated: true },
  );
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

function paginationParams(
  query: { page?: number; pageSize?: number },
): URLSearchParams {
  const params = new URLSearchParams();
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.pageSize !== undefined)
    params.set("pageSize", String(query.pageSize));
  return params;
}

export async function listMyJobs(
  query: { page?: number; pageSize?: number; status?: JobStatus } = {},
): Promise<Paginated<BackendJob>> {
  const params = paginationParams(query);
  if (query.status) params.set("status", query.status);
  return request<Paginated<BackendJob>>(
    `/jobs/mine?${params.toString()}`,
    { authenticated: true },
  );
}

export async function getJob(jobId: string): Promise<BackendJob> {
  return request<BackendJob>(`/jobs/${encodeURIComponent(jobId)}`, {
    authenticated: true,
  });
}

export interface CreateJobInput {
  title: string;
  description: string;
  category: string;
  experienceLevel: "ENTRY" | "INTERMEDIATE" | "EXPERT";
  timeline: string;
  requiredSkills: string[];
  locationPreference: string | null;
  remotePreference: "REMOTE" | "ON_SITE" | "EITHER";
  milestones: Array<{
    title: string;
    description?: string | null;
    amount: string;
    dueAt?: string | null;
  }>;
}

export async function createJob(input: CreateJobInput): Promise<BackendJob> {
  return request<BackendJob>("/jobs", {
    method: "POST",
    body: input,
    authenticated: true,
  });
}

export async function publishJob(jobId: string): Promise<BackendJob> {
  return request<BackendJob>(
    `/jobs/${encodeURIComponent(jobId)}/publish`,
    { method: "POST", authenticated: true },
  );
}

export async function closeJob(jobId: string): Promise<BackendJob> {
  return request<BackendJob>(
    `/jobs/${encodeURIComponent(jobId)}/close`,
    { method: "POST", authenticated: true },
  );
}

export async function listMyProposals(
  query: {
    page?: number;
    pageSize?: number;
    status?: ProposalStatus;
  } = {},
): Promise<Paginated<BackendProposal>> {
  const params = paginationParams(query);
  if (query.status) params.set("status", query.status);
  return request<Paginated<BackendProposal>>(
    `/proposals/mine?${params.toString()}`,
    { authenticated: true },
  );
}

export async function listJobProposals(
  jobId: string,
  query: { page?: number; pageSize?: number; status?: ProposalStatus } = {},
): Promise<Paginated<BackendProposal>> {
  const params = paginationParams(query);
  if (query.status) params.set("status", query.status);
  return request<Paginated<BackendProposal>>(
    `/jobs/${encodeURIComponent(jobId)}/proposals?${params.toString()}`,
    { authenticated: true },
  );
}

export async function submitProposal(
  jobId: string,
  input: {
    coverLetter: string;
    bidAmount: string;
    estimatedDeliveryDays: number;
  },
): Promise<BackendProposal> {
  return request<BackendProposal>(
    `/jobs/${encodeURIComponent(jobId)}/proposals`,
    { method: "POST", body: input, authenticated: true },
  );
}

export async function getProposal(
  proposalId: string,
): Promise<BackendProposal> {
  return request<BackendProposal>(
    `/proposals/${encodeURIComponent(proposalId)}`,
    { authenticated: true },
  );
}

export async function acceptProposal(
  proposalId: string,
): Promise<{ proposal: BackendProposal; order: BackendOrder }> {
  return request<{ proposal: BackendProposal; order: BackendOrder }>(
    `/proposals/${encodeURIComponent(proposalId)}/accept`,
    { method: "POST", authenticated: true },
  );
}

export async function rejectProposal(
  proposalId: string,
): Promise<BackendProposal> {
  return request<BackendProposal>(
    `/proposals/${encodeURIComponent(proposalId)}/reject`,
    { method: "POST", authenticated: true },
  );
}

export async function withdrawProposal(
  proposalId: string,
): Promise<BackendProposal> {
  return request<BackendProposal>(
    `/proposals/${encodeURIComponent(proposalId)}/withdraw`,
    { method: "POST", authenticated: true },
  );
}

export async function listMyOrders(
  query: { page?: number; pageSize?: number; status?: OrderStatus } = {},
): Promise<Paginated<BackendOrder>> {
  const params = paginationParams(query);
  if (query.status) params.set("status", query.status);
  return request<Paginated<BackendOrder>>(
    `/orders/mine?${params.toString()}`,
    { authenticated: true },
  );
}

export async function getOrder(orderId: string): Promise<BackendOrder> {
  return request<BackendOrder>(`/orders/${encodeURIComponent(orderId)}`, {
    authenticated: true,
  });
}

export async function agreeToOrderStart(
  orderId: string,
): Promise<BackendOrder> {
  return request<BackendOrder>(
    `/orders/${encodeURIComponent(orderId)}/start-agreement`,
    { method: "POST", authenticated: true },
  );
}

export async function submitMilestoneWork(
  orderId: string,
  milestoneId: string,
  input: { description: string; links?: string[] },
  resubmit = false,
): Promise<void> {
  const action = resubmit ? "resubmissions" : "submissions";
  return request<void>(
    `/orders/${encodeURIComponent(orderId)}/milestones/${encodeURIComponent(milestoneId)}/${action}`,
    { method: "POST", body: input, authenticated: true },
  );
}

export async function approveMilestone(
  orderId: string,
  milestoneId: string,
): Promise<void> {
  return request<void>(
    `/orders/${encodeURIComponent(orderId)}/milestones/${encodeURIComponent(milestoneId)}/approve`,
    { method: "POST", authenticated: true },
  );
}

export async function requestMilestoneRevision(
  orderId: string,
  milestoneId: string,
  explanation: string,
): Promise<void> {
  return request<void>(
    `/orders/${encodeURIComponent(orderId)}/milestones/${encodeURIComponent(milestoneId)}/request-revision`,
    { method: "POST", body: { explanation }, authenticated: true },
  );
}

export async function completeOrder(orderId: string): Promise<void> {
  return request<void>(`/orders/${encodeURIComponent(orderId)}/complete`, {
    method: "POST",
    authenticated: true,
  });
}

export function createIdempotencyKey(prefix = "sim"): string {
  const safePrefix =
    prefix.replace(/[^A-Za-z0-9._:-]/g, "").slice(0, 24) || "sim";
  const random =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  return `${safePrefix}:${random}`.slice(0, 128);
}

export async function simulateOrderPayment(
  orderId: string,
  outcome: SimulationOutcome,
  idempotencyKey: string,
): Promise<SimulatePaymentResponse> {
  return request<SimulatePaymentResponse>(
    `/orders/${encodeURIComponent(orderId)}/payments/simulate`,
    {
      method: "POST",
      body: { outcome },
      headers: { "Idempotency-Key": idempotencyKey },
      authenticated: true,
    },
  );
}

export async function listMyPayments(
  query: { page?: number; pageSize?: number } = {},
): Promise<Paginated<SimulatedPaymentSummary> & { simulationOnly: true }> {
  const params = paginationParams(query);
  const search = params.toString();
  return request<Paginated<SimulatedPaymentSummary> & { simulationOnly: true }>(
    `/payments/mine${search ? `?${search}` : ""}`,
    { authenticated: true },
  );
}

export async function getPayment(
  paymentId: string,
): Promise<SimulatedPaymentSummary & { simulationOnly: true }> {
  return request<SimulatedPaymentSummary & { simulationOnly: true }>(
    `/payments/${encodeURIComponent(paymentId)}`,
    { authenticated: true },
  );
}

export async function getOrderEscrows(
  orderId: string,
): Promise<OrderEscrowResponse> {
  return request<OrderEscrowResponse>(
    `/orders/${encodeURIComponent(orderId)}/escrow`,
    { authenticated: true },
  );
}

export async function listMyFinancialTransactions(
  query: { page?: number; pageSize?: number } = {},
): Promise<Paginated<FinancialTransactionItem> & { simulationOnly: true }> {
  const params = paginationParams(query);
  const search = params.toString();
  return request<
    Paginated<FinancialTransactionItem> & { simulationOnly: true }
  >(`/financial-transactions/mine${search ? `?${search}` : ""}`, {
    authenticated: true,
  });
}

export async function releaseOrderEscrow(
  orderId: string,
  idempotencyKey: string,
): Promise<EscrowOperationResponse> {
  return request<EscrowOperationResponse>(
    `/orders/${encodeURIComponent(orderId)}/escrow/release`,
    {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      authenticated: true,
    },
  );
}

export async function refundOrderEscrow(
  orderId: string,
  idempotencyKey: string,
): Promise<EscrowOperationResponse> {
  return request<EscrowOperationResponse>(
    `/orders/${encodeURIComponent(orderId)}/escrow/refund`,
    {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      authenticated: true,
    },
  );
}

export async function listNotifications(
  query: { page?: number; pageSize?: number; unreadOnly?: boolean } = {},
): Promise<Paginated<BackendNotification>> {
  const params = paginationParams(query);
  if (query.unreadOnly !== undefined)
    params.set("unreadOnly", String(query.unreadOnly));
  return request<Paginated<BackendNotification>>(
    `/notifications?${params.toString()}`,
    { authenticated: true },
  );
}

export async function getUnreadNotificationCount(): Promise<{
  unreadCount: number;
}> {
  return request<{ unreadCount: number }>("/notifications/unread-count", {
    authenticated: true,
  });
}

export async function markNotificationRead(
  notificationId: string,
): Promise<BackendNotification> {
  return request<BackendNotification>(
    `/notifications/${encodeURIComponent(notificationId)}/read`,
    { method: "PATCH", authenticated: true },
  );
}

export async function markAllNotificationsRead(): Promise<{
  updatedCount: number;
}> {
  return request<{ updatedCount: number }>("/notifications/read-all", {
    method: "PATCH",
    authenticated: true,
  });
}

export async function getPublicReputation(
  userId: string,
): Promise<BackendReputation> {
  return request<BackendReputation>(
    `/users/${encodeURIComponent(userId)}/reputation`,
  );
}

export async function getPublicReviews(
  userId: string,
  query: { page?: number; pageSize?: number } = {},
): Promise<Paginated<BackendReview>> {
  const params = paginationParams(query);
  return request<Paginated<BackendReview>>(
    `/users/${encodeURIComponent(userId)}/reviews?${params.toString()}`,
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

export async function getAdminVerifications(params: {
  page?: number;
  limit?: number;
  status?: string;
}): Promise<import("./apiTypes").AdminVerificationsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.status && params.status !== "ALL") qs.set("status", params.status);
  const query = qs.toString();
  return request<import("./apiTypes").AdminVerificationsResponse>(
    `/admin/verifications${query ? `?${query}` : ""}`,
    { authenticated: true },
  );
}

export async function approveAdminVerification(
  submissionId: string,
  reason?: string,
): Promise<{ updated: boolean; id: string; status: string }> {
  return request(`/admin/verifications/${submissionId}/approve`, {
    method: "PATCH",
    authenticated: true,
    body: { reason },
  });
}

export async function rejectAdminVerification(
  submissionId: string,
  reason: string,
): Promise<{ updated: boolean; id: string; status: string }> {
  return request(`/admin/verifications/${submissionId}/reject`, {
    method: "PATCH",
    authenticated: true,
    body: { reason },
  });
}

export async function getAdminModerationReports(params: {
  page?: number;
  limit?: number;
  status?: string;
}): Promise<import("./apiTypes").AdminModerationReportsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.status && params.status !== "ALL") qs.set("status", params.status);
  const query = qs.toString();
  return request<import("./apiTypes").AdminModerationReportsResponse>(
    `/admin/moderation/reports${query ? `?${query}` : ""}`,
    { authenticated: true },
  );
}

export async function moderateAdminReviewReport(
  reportId: string,
  action: "DISMISS" | "HIDE_REVIEW" | "RESTORE_REVIEW" | "MARK_REVIEWED",
  reason: string,
): Promise<{ updated: boolean; id: string; action: string }> {
  return request(`/admin/moderation/reports/${reportId}`, {
    method: "PATCH",
    authenticated: true,
    body: { action, reason },
  });
}

export async function getMyVerification(): Promise<
  import("./apiTypes").MyVerificationResponse
> {
  return request<import("./apiTypes").MyVerificationResponse>(
    "/users/me/verification",
    { authenticated: true },
  );
}

export async function submitMyVerification(
  category: string,
  summary: string,
): Promise<import("./apiTypes").MyVerificationSubmission> {
  return request<import("./apiTypes").MyVerificationSubmission>(
    "/users/me/verification",
    {
      method: "POST",
      authenticated: true,
      body: { category, summary },
    },
  );
}

export async function getAdminOrders(params: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
}): Promise<import("./apiTypes").AdminOrdersResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.status && params.status !== "ALL") qs.set("status", params.status);
  const query = qs.toString();
  return request(`/admin/orders${query ? `?${query}` : ""}`, { authenticated: true });
}

export async function getAdminOrderDetails(
  orderId: string,
): Promise<import("./apiTypes").AdminOrderDetailsResponse> {
  return request(`/admin/orders/${orderId}`, { authenticated: true });
}

export async function getAdminDisputes(params: {
  page?: number;
  limit?: number;
  status?: string;
}): Promise<import("./apiTypes").AdminDisputesResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.status && params.status !== "ALL") qs.set("status", params.status);
  const query = qs.toString();
  return request(`/admin/disputes${query ? `?${query}` : ""}`, { authenticated: true });
}

export async function resolveAdminDispute(
  disputeId: string,
  resolution: "RESOLVED_CLIENT" | "RESOLVED_FREELANCER" | "DISMISSED",
  reason: string,
): Promise<{ updated: boolean; id: string; resolution: string }> {
  return request(`/admin/disputes/${disputeId}/resolve`, {
    method: "PATCH",
    authenticated: true,
    body: { resolution, reason },
  });
}

export async function getAdminFinanceTransactions(params: {
  page?: number;
  limit?: number;
  type?: string;
  status?: string;
}): Promise<import("./apiTypes").AdminFinanceTransactionsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set("page", String(params.page));
  if (params.limit) qs.set("limit", String(params.limit));
  if (params.type && params.type !== "ALL") qs.set("type", params.type);
  if (params.status && params.status !== "ALL") qs.set("status", params.status);
  const query = qs.toString();
  return request(`/admin/finance/transactions${query ? `?${query}` : ""}`, {
    authenticated: true,
  });
}

export async function getOrderDisputes(
  orderId: string,
): Promise<{ data: import("./apiTypes").OrderDisputeItem[] }> {
  return request(`/orders/${orderId}/disputes`, { authenticated: true });
}

export async function openOrderDispute(
  orderId: string,
  reason: string,
): Promise<import("./apiTypes").OrderDisputeItem> {
  return request(`/orders/${orderId}/disputes`, {
    method: "POST",
    authenticated: true,
    body: { reason },
  });
}

export async function listFreelancers(params?: {
  search?: string;
  category?: string;
  availableOnly?: boolean;
  verifiedOnly?: boolean;
  maxHourlyRateCents?: number;
  page?: number;
  limit?: number;
}): Promise<import("./apiTypes").PaginatedFreelancersResponse> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set("search", params.search);
  if (params?.category) qs.set("category", params.category);
  if (params?.availableOnly) qs.set("availableOnly", "true");
  if (params?.verifiedOnly) qs.set("verifiedOnly", "true");
  if (params?.maxHourlyRateCents !== undefined) {
    qs.set("maxHourlyRateCents", String(params.maxHourlyRateCents));
  }
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  return request(`/users/freelancers${suffix}`, { authenticated: true });
}

export async function getFreelancerProfile(
  id: string,
): Promise<import("./apiTypes").FreelancerPublicProfile> {
  return request(`/users/freelancers/${id}`, { authenticated: true });
}

export async function updateMyClientProfile(body: {
  displayName?: string;
  company?: string;
  location?: string;
  industry?: string;
  bio?: string;
}): Promise<unknown> {
  return request("/users/me/client-profile", {
    method: "PATCH",
    authenticated: true,
    body,
  });
}

export async function updateMyFreelancerProfile(
  body: import("./apiTypes").UpdateFreelancerProfileRequest,
): Promise<unknown> {
  return request("/users/me/freelancer-profile", {
    method: "PATCH",
    authenticated: true,
    body,
  });
}

export async function listMyPortfolio(): Promise<
  import("./apiTypes").PortfolioItem[]
> {
  return request("/users/me/portfolio", { authenticated: true });
}

export async function createPortfolioItem(body: {
  title: string;
  description?: string;
  category?: string;
  skills?: string[];
  mediaUrl?: string;
  mediaType?: "IMAGE" | "VIDEO";
  projectUrl?: string;
  sortOrder?: number;
  isPublished?: boolean;
}): Promise<import("./apiTypes").PortfolioItem> {
  return request("/users/me/portfolio", {
    method: "POST",
    authenticated: true,
    body,
  });
}

export async function updatePortfolioItem(
  itemId: string,
  body: Partial<{
    title: string;
    description: string;
    category: string;
    skills: string[];
    mediaUrl: string;
    mediaType: "IMAGE" | "VIDEO";
    projectUrl: string;
    sortOrder: number;
    isPublished: boolean;
  }>,
): Promise<import("./apiTypes").PortfolioItem> {
  return request(`/users/me/portfolio/${itemId}`, {
    method: "PATCH",
    authenticated: true,
    body,
  });
}

export async function deletePortfolioItem(itemId: string): Promise<unknown> {
  return request(`/users/me/portfolio/${itemId}`, {
    method: "DELETE",
    authenticated: true,
  });
}

export async function listMyLinks(): Promise<
  import("./apiTypes").FreelancerLink[]
> {
  return request("/users/me/links", { authenticated: true });
}

export async function createFreelancerLink(body: {
  label: string;
  url: string;
  sortOrder?: number;
}): Promise<import("./apiTypes").FreelancerLink> {
  return request("/users/me/links", {
    method: "POST",
    authenticated: true,
    body,
  });
}

export async function updateFreelancerLink(
  linkId: string,
  body: Partial<{ label: string; url: string; sortOrder: number }>,
): Promise<import("./apiTypes").FreelancerLink> {
  return request(`/users/me/links/${linkId}`, {
    method: "PATCH",
    authenticated: true,
    body,
  });
}

export async function deleteFreelancerLink(linkId: string): Promise<unknown> {
  return request(`/users/me/links/${linkId}`, {
    method: "DELETE",
    authenticated: true,
  });
}
