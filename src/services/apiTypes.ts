export type BackendRole = "CLIENT" | "FREELANCER";
export type AccountStatus = "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
export type JobRemotePreference = "REMOTE" | "ON_SITE" | "EITHER";

export interface BrowseJobsQuery {
  page?: number;
  pageSize?: number;
  category?: string;
  requiredSkills?: string[];
  budgetMin?: string;
  budgetMax?: string;
  remotePreference?: JobRemotePreference;
  location?: string;
}

export interface BackendJobMilestone {
  id: string;
  jobId: string;
  title: string;
  description: string | null;
  amount: string;
  position: number;
  dueAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BrowseJob {
  id: string;
  clientId: string;
  title: string;
  description: string;
  category: string;
  experienceLevel: "ENTRY" | "INTERMEDIATE" | "EXPERT";
  timeline: string;
  requiredSkills: string[];
  locationPreference: string | null;
  remotePreference: JobRemotePreference;
  budget: string;
  status: "OPEN";
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  milestones: BackendJobMilestone[];
  client: {
    clientProfile: {
      displayName: string | null;
    } | null;
  };
}

export interface BrowseJobsResponse {
  items: BrowseJob[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface GoogleLoginRequest {
  idToken: string;
  nonce: string;
  role?: BackendRole;
  deviceLabel?: string;
}

export interface GoogleNonceResponse {
  nonce: string;
  expiresIn: number;
}

export interface AuthUser {
  id: string;
  email: string;
  emailVerifiedAt: string | null;
  emailVerified: boolean;
  role: BackendRole;
  status: AccountStatus;
}

export interface AuthSession {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: string;
}

export interface GoogleLoginResponse {
  user: AuthUser;
  session: AuthSession;
}

export interface RefreshSessionResponse {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: string;
  refreshExpiresAt: string;
}

export interface CurrentUserProfile {
  type: BackendRole;
  displayName: string | null;
}

export interface CurrentUserResponse {
  id: string;
  email: string;
  emailVerified: boolean;
  role: BackendRole;
  status: AccountStatus;
  profile: CurrentUserProfile;
  administrativePermissions: string[];
}

export interface SessionSummary {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  absoluteExpiresAt: string;
  deviceLabel: string | null;
  userAgent: string | null;
  isCurrent: boolean;
}
