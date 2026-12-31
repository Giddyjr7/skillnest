# Phase 1: Freelancer Profile Data Availability Audit

**Date:** 2026-12-31  
**Scope:** `browse.tsx`, `talent/[id].tsx`, `settings.tsx`, `GET /v1/users/freelancers`, `GET /v1/users/freelancers/:id`, `PATCH /v1/users/me/freelancer-profile`

---

## 1. Data Availability Matrix

| UI Section / Field | Screen(s) | Current Data Source | Status | Required Backend Support | Recommended Action |
|---|---|---|---|---|---|
| `displayName` | Browse, Profile, Settings | `FreelancerProfile.displayName` via `/users/freelancers` & `/users/freelancers/:id` | **LIVE** | Existing | None |
| `headline` | Browse, Profile, Settings | `FreelancerProfile.headline` | **LIVE** | Existing | None |
| `location` | Browse, Profile, Settings | `FreelancerProfile.location` | **LIVE** | Existing | None |
| `bio` | Browse, Profile, Settings | `FreelancerProfile.bio` | **LIVE** | Existing | None |
| `skills` | Browse, Profile, Settings | `FreelancerProfile.skills` (`String[]`) | **LIVE** | Existing | None |
| `category` | Browse (filter), Settings | `FreelancerProfile.category` | **LIVE** | Existing | None |
| `hourlyRateCents` | Browse, Profile, Settings | `FreelancerProfile.hourlyRateCents` | **LIVE** | Existing | None |
| `availabilityStatus` | Browse, Profile, Settings | `FreelancerProfile.availabilityStatus` (`AVAILABLE`/`BUSY`/`AWAY`) | **LIVE** | Existing | None |
| `isVerified` | Browse, Profile | `VerificationSubmission` (`status = APPROVED`) | **LIVE** | Existing | None |
| `averageRating` & `reviewsCount` | Browse, Profile | Aggregated from `Review` (`receivedReviews`) | **LIVE** | Existing | None |
| `ordersCount` | Browse, Profile | `_count.freelancerOrders` | **LIVE** | Existing | None |
| `reviews` (list) | Profile | `Review` + reviewer `displayName` | **LIVE** | Existing | None |
| External Links (`YouTube`, `Behance`, `Portfolio Site`) | Profile | `SAMPLE_EXTERNAL_LINKS` constant | **MOCKED** | Add `portfolioLinks` (`Json?` or `String[]`) to `FreelancerProfile` + `UpdateFreelancerProfileDto` | Add in next schema/API pass |
| Portfolio Grid (6 items, image/video + duration) | Profile | `SAMPLE_PORTFOLIO_ITEMS` constant | **MOCKED** | `PortfolioItem` model (`userId`, `mediaUrl`, `type`, `durationSeconds`) + upload/list endpoints | Design & implement in Phase 2 (`profiles` module) |
| Services Card (title, delivery, starting price) | Profile | Derived preview from `headline` & `hourlyRateCents` | **MOCKED / PARTIAL** | `gigs` module (`Gig` model + `GET /gigs?freelancerId=...`) | Implement in Phase 2 (`gigs` module) |
| Avatar Image | Browse, Profile | Initials badge (`displayName[0]`) | **MISSING** | `avatarUrl` on `User` or `FreelancerProfile` | Optional enhancement |
| Direct `Message` action | Profile | Informational notice | **MISSING** | `messages` module (`POST /messages/threads`) | Implement in Phase 2 (`messages` module) |

---

## 2. Backend Recommendations

1. **Extend `FreelancerProfile` (low-risk, additive):**
   - Add `portfolioLinks String[] @default([])` (or `Json?`) and `avatarUrl String?` to `FreelancerProfile` and expose them in `GET /users/freelancers/:id` and `PATCH /users/me/freelancer-profile`.
2. **Phase 2 Modules (`gigs`, `profiles`, `messages`):**
   - Implement `PortfolioItem` in `profiles` module for the 3-column Portfolio grid.
   - Implement `Gig` in `gigs` module for the Services side card.
   - Implement `messages` controller for the `Message` button on `/talent/[id]`.

---

## 3. Client Profile Data Availability (Updated 2026-12-31)

| UI Section / Field | Screen(s) | Current Data Source | Status | Required Backend Support | Recommended Action |
|---|---|---|---|---|---|
| `displayName` | Settings (`/settings`) | `ClientProfile.displayName` via `GET /users/me` & `PATCH /users/me/client-profile` | **LIVE** | Existing | None |
| `company` | Settings (`/settings`) | `ClientProfile.company` via `GET /users/me` & `PATCH /users/me/client-profile` | **LIVE (Local)** | Migration `20261231045805_add_client_profile_fields` | Deploy migration to production |
| `location` | Settings (`/settings`) | `ClientProfile.location` via `GET /users/me` & `PATCH /users/me/client-profile` | **LIVE (Local)** | Migration `20261231045805_add_client_profile_fields` | Deploy migration to production |
| `industry` | Settings (`/settings`) | `ClientProfile.industry` via `GET /users/me` & `PATCH /users/me/client-profile` | **LIVE (Local)** | Migration `20261231045805_add_client_profile_fields` | Deploy migration to production |
| `bio` | Settings (`/settings`) | `ClientProfile.bio` via `GET /users/me` & `PATCH /users/me/client-profile` | **LIVE (Local)** | Migration `20261231045805_add_client_profile_fields` | Deploy migration to production |
| Account / Logout tab | Settings (`/settings`) | `Account` tab (renamed from `Danger Zone`) | **LIVE** | Existing `/auth/logout` | None |

---

## 4. Phase 2: Portfolio & External Links Data Availability (2026-12-31)

| UI Section / Field | Screen(s) | Current Data Source | Status | Required Backend Support | Recommended Action |
|---|---|---|---|---|---|
| Portfolio Projects (`title`, `description`, `mediaUrl`, `mediaType`, `projectUrl`, `sortOrder`) | Profile (`/talent/[id]`), Settings (`/settings`) | `PortfolioItem` via `GET /users/freelancers/:id` & `/users/me/portfolio` | **LIVE (Local)** | Migration `20261231122326_add_freelancer_portfolio_and_links` | Deploy migration to production |
| External Profile Links (`label`, `url`, `sortOrder`) | Profile (`/talent/[id]`), Settings (`/settings`) | `FreelancerLink` via `GET /users/freelancers/:id` & `/users/me/links` | **LIVE (Local)** | Migration `20261231122326_add_freelancer_portfolio_and_links` | Deploy migration to production |
| Direct File/Image Upload | Settings (`/settings`) | URL-based (`mediaUrl`) | **MISSING (Storage)** | Object storage provider (S3 / Supabase Storage) | Future enhancement |
| Services Card | Profile (`/talent/[id]`) | Preview derived from `headline` & `hourlyRateCents` | **MOCKED / PARTIAL** | `gigs` module | Future Phase |
| Direct `Message` action | Profile (`/talent/[id]`) | Informational notice | **MISSING** | `messages` module | Future Phase |
