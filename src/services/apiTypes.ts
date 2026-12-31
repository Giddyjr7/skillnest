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

export type JobStatus =
  | "DRAFT"
  | "OPEN"
  | "IN_PROGRESS"
  | "CLOSED"
  | "COMPLETED";
export type ProposalStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "WITHDRAWN";
export type OrderStatus = "AWAITING_FUNDING" | "IN_PROGRESS" | "COMPLETED";
export type OrderMilestoneStatus =
  | "PENDING"
  | "IN_PROGRESS"
  | "SUBMITTED"
  | "REVISION_REQUESTED"
  | "APPROVED";

export interface Paginated<T> {
  items: T[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface BackendJob {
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
  status: JobStatus;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  milestones: BackendJobMilestone[];
  proposalCount?: number;
  client?: {
    clientProfile: {
      displayName: string | null;
    } | null;
  };
}

export interface BackendProposal {
  id: string;
  jobId: string;
  freelancerId: string;
  coverLetter: string;
  bidAmount: string;
  estimatedDeliveryDays: number;
  status: ProposalStatus;
  createdAt: string;
  updatedAt: string;
  acceptedAt: string | null;
  rejectedAt: string | null;
  withdrawnAt: string | null;
  job: Pick<
    BackendJob,
    | "id"
    | "title"
    | "category"
    | "experienceLevel"
    | "timeline"
    | "budget"
    | "status"
    | "remotePreference"
    | "locationPreference"
    | "publishedAt"
  > & {
    client?: {
      clientProfile: { displayName: string | null } | null;
    };
  };
  freelancer?: {
    id: string;
    freelancerProfile: { displayName: string | null } | null;
  };
}

export interface BackendOrderMilestone {
  id?: string;
  title?: string;
  description?: string | null;
  amount?: string;
  position?: number;
  dueAt?: string | null;
  status: OrderMilestoneStatus;
  submissions?: Array<{
    id: string;
    version: number;
    description: string;
    links: string[];
    submittedAt: string;
  }>;
}

export interface BackendOrder {
  id: string;
  jobId: string;
  clientId: string;
  freelancerId: string;
  status: OrderStatus;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  clientStartAgreedAt: string | null;
  freelancerStartAgreedAt: string | null;
  job: Pick<BackendJob, "id" | "title" | "budget" | "category">;
  client: {
    id: string;
    clientProfile: { displayName: string | null } | null;
  };
  freelancer: {
    id: string;
    freelancerProfile: { displayName: string | null } | null;
  };
  proposal: {
    id: string;
    bidAmount: string;
    estimatedDeliveryDays: number;
    acceptedAt: string | null;
  };
  milestones: BackendOrderMilestone[];
  progress?: {
    approvedMilestones: number;
    totalMilestones: number;
    percentage: number;
  };
}

export interface BackendNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  relatedEntityType: string | null;
  relatedEntityId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface BackendReview {
  id: string;
  rating: number;
  comment: string;
  createdAt: string;
  reviewer: {
    id: string;
    displayName: string;
  };
}

export interface BackendReputation {
  userId: string;
  averageRating: number | null;
  totalReviews: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}

export interface GoogleLoginRequest {
  idToken: string;
  nonce: string;
  role?: BackendRole;
  deviceLabel?: string;
}

export type AdminPermission =
  | "ADMIN_GRANT"
  | "USER_VIEW"
  | "USER_MANAGE"
  | "ANALYTICS_VIEW"
  | "AUDIT_VIEW"
  | "VERIFICATION_REVIEW"
  | "MODERATION_MANAGE"
  | "ORDER_VIEW"
  | "DISPUTE_RESOLVE"
  | "FINANCE_VIEW";

export interface AdminUserIdentity {
  id: string;
  email: string;
  name: string;
}

export interface AdminMeResponse {
  user: AdminUserIdentity;
  permissions: AdminPermission[];
}

export interface AdminUserSummary {
  id: string;
  name: string;
  email: string;
  role: BackendRole;
  status: "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
  createdAt: string;
}

export interface AdminPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AdminUsersResponse {
  data: AdminUserSummary[];
  pagination: AdminPaginationMeta;
}

export interface AdminUserDetailsResponse extends AdminUserSummary {
  profile: Record<string, unknown> | null;
  activity: {
    jobsPosted: number;
    proposalsSubmitted: number;
    ordersAsClient: number;
    ordersAsFreelancer: number;
    reviewsReceived: number;
  };
}

export interface AdminAnalyticsOverviewResponse {
  users: {
    totalUsers: number;
    clients: number;
    freelancers: number;
    activeUsers: number;
    suspendedUsers: number;
    newRegistrationsLast7Days: number;
  };
  marketplace: {
    totalJobs: number;
    openJobs: number;
    completedJobs: number;
    activeOrders: number;
    pendingProposals: number;
  };
  financials: {
    simulated: true;
    simulatedGmvCents: number;
    simulatedPlatformRevenueCents: number | null;
    simulatedEscrowHeldCents: number;
    completedSimulatedTransactions: number;
    pendingSimulatedTransactions: number;
  };
  activity: {
    recentRegistrations: {
      id: string;
      email: string;
      role: BackendRole;
      createdAt: string;
    }[];
    recentAdminEvents: {
      id: string;
      action: string;
      reason: string;
      createdAt: string;
      actorEmail: string;
      targetEmail: string | null;
    }[];
  };
}

export interface AdminAuditLogItem {
  id: string;
  action: string;
  permission: AdminPermission;
  reason: string;
  createdAt: string;
  actor: { id: string; email: string } | null;
  target: { id: string; email: string } | null;
}

export interface AdminAuditLogsResponse {
  data: AdminAuditLogItem[];
  pagination: AdminPaginationMeta;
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

export type SimulationOutcome = "SUCCESS" | "FAILURE";
export type PaymentStatus =
  | "PENDING"
  | "PROCESSING"
  | "SUCCEEDED"
  | "FAILED"
  | "CANCELLED";
export type EscrowStatus = "HELD" | "RELEASED" | "REFUNDED";
export type FinancialTransactionType =
  | "PAYMENT_FUNDING"
  | "ESCROW_RELEASE"
  | "ESCROW_REFUND";
export type FinancialTransactionStatus = "SUCCEEDED" | "FAILED";

export interface SimulatedPaymentSummary {
  id: string;
  orderId?: string;
  status: PaymentStatus;
  amount: string;
  currency: string;
  reference: string;
  providerIdentifier: string;
  failureReason: string | null;
  createdAt: string;
}

export interface SimulatedEscrowSummary {
  id: string;
  orderId?: string;
  amountHeld: string;
  currency: string;
  status: EscrowStatus;
  createdAt: string;
  releasedAt: string | null;
  refundedAt: string | null;
  payment?: {
    id: string;
    status: PaymentStatus;
    reference: string;
    providerIdentifier: string;
  };
}

export interface FinancialTransactionItem {
  id: string;
  orderId?: string;
  paymentId?: string | null;
  type: FinancialTransactionType;
  amount: string;
  currency: string;
  status: FinancialTransactionStatus;
  reference: string;
  description?: string;
  createdAt: string;
}

export interface OrderEscrowResponse {
  simulationOnly: true;
  items: SimulatedEscrowSummary[];
  active: SimulatedEscrowSummary | null;
}

export interface SimulatePaymentResponse {
  simulationOnly: true;
  orderId: string;
  payment: SimulatedPaymentSummary;
  escrow: SimulatedEscrowSummary | null;
  transaction: FinancialTransactionItem;
}

export interface EscrowOperationResponse {
  simulationOnly: true;
  orderId: string;
  escrow: SimulatedEscrowSummary;
  transaction: FinancialTransactionItem;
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

export interface AdminVerificationItem {
  id: string;
  category: string;
  summary: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  decisionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
  applicant: { id: string; email: string; name: string };
  reviewedBy: { id: string; email: string } | null;
}

export interface AdminVerificationsResponse {
  data: AdminVerificationItem[];
  pagination: AdminPaginationMeta;
}

export interface AdminModerationReportItem {
  id: string;
  reason: string;
  details: string | null;
  status: "OPEN" | "REVIEWED" | "DISMISSED";
  reviewedAt: string | null;
  createdAt: string;
  reporter: { id: string; email: string };
  reviewedBy: { id: string; email: string } | null;
  review: {
    id: string;
    rating: number;
    comment: string;
    moderationStatus: "VISIBLE" | "FLAGGED" | "HIDDEN";
    reviewer: { id: string; email: string };
    reviewee: { id: string; email: string };
    moderationActions: {
      id: string;
      action: string;
      reason: string;
      createdAt: string;
      actor: { id: string; email: string } | null;
    }[];
  };
}

export interface AdminModerationReportsResponse {
  data: AdminModerationReportItem[];
  pagination: AdminPaginationMeta;
}

export interface MyVerificationSubmission {
  id: string;
  category: string;
  summary: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  decisionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface MyVerificationResponse {
  currentStatus: "PENDING" | "APPROVED" | "REJECTED" | null;
  latestSubmission: MyVerificationSubmission | null;
  history: MyVerificationSubmission[];
}

export interface AdminOrderSummary {
  id: string;
  status: "AWAITING_FUNDING" | "IN_PROGRESS" | "COMPLETED";
  jobTitle: string;
  client: { id: string; email: string };
  freelancer: { id: string; email: string };
  milestoneCount: number;
  disputeCount: number;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface AdminOrdersResponse {
  data: AdminOrderSummary[];
  pagination: AdminPaginationMeta;
}

export interface AdminOrderDetailsResponse extends AdminOrderSummary {
  milestones: {
    id: string;
    title: string;
    amountCents: number;
    status: string;
    createdAt: string;
  }[];
  escrows: { id: string; status: string; amountHeldCents: number }[];
  activities: { id: string; type: string; createdAt: string }[];
}

export interface AdminDisputeSummary {
  id: string;
  orderId: string;
  orderStatus: string;
  jobTitle: string;
  client: { id: string; email: string };
  freelancer: { id: string; email: string };
  openedBy: { id: string; email: string };
  resolvedBy: { id: string; email: string } | null;
  reason: string;
  status: "OPEN" | "RESOLVED_CLIENT" | "RESOLVED_FREELANCER" | "DISMISSED";
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

export interface AdminDisputesResponse {
  data: AdminDisputeSummary[];
  pagination: AdminPaginationMeta;
}

export interface AdminFinanceTransactionsResponse {
  simulated: true;
  summary: {
    simulatedEscrowHeldCents: number;
    simulatedEscrowReleasedCents: number;
    simulatedEscrowRefundedCents: number;
    platformRevenueCents: number | null;
  };
  data: {
    id: string;
    orderId: string;
    type: "PAYMENT_FUNDING" | "ESCROW_RELEASE" | "ESCROW_REFUND";
    status: "SUCCEEDED" | "FAILED";
    amountCents: number;
    createdAt: string;
  }[];
  pagination: AdminPaginationMeta;
}

export interface OrderDisputeItem {
  id: string;
  orderId: string;
  reason: string;
  status: "OPEN" | "RESOLVED_CLIENT" | "RESOLVED_FREELANCER" | "DISMISSED";
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
  openedBy?: { id: string; email: string };
}

export type AvailabilityStatus = "AVAILABLE" | "BUSY" | "AWAY";

export interface FreelancerDirectoryItem {
  id: string;
  displayName: string;
  headline: string | null;
  location: string | null;
  bio: string | null;
  skills: string[];
  category: string | null;
  hourlyRateCents: number | null;
  availabilityStatus: AvailabilityStatus;
  isVerified: boolean;
  averageRating: number | null;
  joinedAt: string;
  ordersCount: number;
  reviewsCount: number;
}

export interface FreelancerPublicReview {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  reviewerName: string;
}

export interface PortfolioItem {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  skills: string[];
  mediaUrl: string | null;
  mediaType: "IMAGE" | "VIDEO";
  projectUrl: string | null;
  sortOrder: number;
  isPublished?: boolean;
}

export interface FreelancerLink {
  id: string;
  label: string;
  url: string;
  sortOrder: number;
}

export interface FreelancerPublicProfile extends FreelancerDirectoryItem {
  portfolioItems: PortfolioItem[];
  externalLinks: FreelancerLink[];
  reviews: FreelancerPublicReview[];
}

export interface UpdateFreelancerProfileRequest {
  displayName?: string;
  headline?: string;
  location?: string;
  bio?: string;
  skills?: string[];
  category?: string;
  hourlyRateCents?: number;
  availabilityStatus?: AvailabilityStatus;
}

export interface PaginatedFreelancersResponse {
  data: FreelancerDirectoryItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
