export type BackendRole = "CLIENT" | "FREELANCER";
export type AccountStatus = "ACTIVE" | "SUSPENDED" | "DEACTIVATED";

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
