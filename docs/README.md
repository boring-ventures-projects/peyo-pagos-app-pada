# Peyo Pagos Mobile App - Complete Documentation

**Version:** 52.0.75
**Framework:** React Native + Expo SDK 54
**Last Updated:** 2024-11-21

---

## Table of Contents

1. [Project Introduction](#1-project-introduction)
2. [Technology Stack](#2-technology-stack)
3. [Architecture Overview](#3-architecture-overview)
4. [Folder Structure](#4-folder-structure)
5. [Installation & Setup](#5-installation--setup)
6. [Environment Variables](#6-environment-variables)
7. [Screen Documentation](#7-screen-documentation)
   - [7.1 Public Screens](#71-public-screens-unauthenticated)
   - [7.2 KYC Screens](#72-kyc-screens)
   - [7.3 Wallet Section](#73-wallet-section-screens)
   - [7.4 QR Payment Section](#74-qr-payment-section-screens)
   - [7.5 Profile Section](#75-profile-section-screens)
8. [Component Library](#8-component-library)
9. [State Management](#9-state-management)
10. [Services & API Integration](#10-services--api-integration)
11. [Navigation & Routing](#11-navigation--routing)
12. [Development Workflow](#12-development-workflow)
13. [Build & Deployment](#13-build--deployment)
14. [Testing](#14-testing)
15. [Troubleshooting](#15-troubleshooting)

---

## 1. Project Introduction

### 1.1 Overview

The **Peyo Pagos Mobile App** is a comprehensive fintech application built with React Native and Expo that provides users with cryptocurrency wallet management, virtual banking, and payment card services.

**Key Capabilities:**
- **Multi-Chain Wallets** - Solana, Base, Ethereum support
- **Virtual Banking** - Bank-like accounts for deposits/withdrawals
- **Payment Cards** - Virtual and physical card management
- **QR Payments** - Instant payments via QR codes
- **P2P Transfers** - Peer-to-peer money transfers
- **KYC Verification** - Identity verification flow
- **Support System** - In-app customer support

### 1.2 Current Status

**Migration in Progress:**
- ✅ **66 Service Files** - Current service layer
- ✅ **21 Zustand Stores** - State management
- 🔄 **Backend Migration** - Moving to centralized API
- 📱 **Expo SDK 54** - Latest stable version

**Architecture Shift:**
```
Current: Mobile App → Direct API calls → Bridge/Moon/Supabase
Target:  Mobile App → Backend API → Bridge/Moon/Supabase
```

---

## 2. Technology Stack

### 2.1 Core Technologies

| Technology | Version | Purpose |
|------------|---------|---------|
| **React Native** | 0.81.5 | Mobile framework |
| **Expo** | ~54.0.25 | Development platform |
| **React** | 19.1.0 | UI library |
| **TypeScript** | 5.x | Type safety |
| **Expo Router** | ~6.0.15 | File-based navigation |

### 2.2 State & Data Management

- **Zustand** - Global state (21 stores)
- **TanStack React Query** - Server state & caching
- **Formik** - Form management
- **Yup** - Form validation
- **AsyncStorage** - Local persistence

### 2.3 Backend Services

| Service | Purpose | Status |
|---------|---------|--------|
| **Supabase** | Auth, database, storage | ✅ Active |
| **Bridge.xyz** | Financial rails | ✅ Active |
| **Moon API** | Card issuing | ✅ Active |
| **Peyo Backend** | Centralized API | 🔄 Migrating |

### 2.4 Native Modules

| Module | Purpose |
|--------|---------|
| **expo-local-authentication** | Biometrics |
| **expo-camera** | QR scanning |
| **expo-secure-store** | Encrypted storage |
| **expo-haptics** | Haptic feedback |
| **expo-print** | PDF generation |

---

## 3. Architecture Overview

### 3.1 Application Architecture

```
┌─────────────────────────────────┐
│   React Native + Expo SDK 54    │
└──────────┬──────────────────────┘
           │
    ┌──────┴──────┐
    │             │
┌───▼────┐   ┌───▼────┐
│ Router │   │ Stores │
│(Expo)  │   │(Zustand)│
└───┬────┘   └───┬────┘
    │            │
┌───▼────────────▼────┐
│   Service Layer     │
│   (66 services)     │
└───┬────────────┬────┘
    │            │
┌───▼───┐   ┌───▼───┐
│External│   │Backend│
│  APIs  │   │  API  │
└────────┘   └───────┘
```

### 3.2 Navigation Structure

```
app/
├── (public)/        # Login, Register
├── (auth)/          # KYC Flow (4 steps)
└── (private)/       # Main App
    ├── index        # Dashboard
    ├── cards/       # Card Management
    ├── qr-payments/ # QR Payments
    └── profile/     # Settings
```

---

## 4. Folder Structure

### 4.1 Root Directory

```
peyo-pagos-app/
├── app/              # Application code
├── assets/           # Static assets
├── docs/             # Documentation
├── prisma/           # Prisma types only
├── scripts/          # Utility scripts
│
├── app.config.js     # Expo config
├── package.json      # Dependencies
├── tsconfig.json     # TypeScript config
├── .env              # Environment vars
└── CLAUDE.md         # AI guidance
```

### 4.2 App Directory

```
app/
├── _layout.tsx       # Root layout
│
├── (public)/         # Unauthenticated
│   ├── index.tsx     # Login
│   ├── register.tsx  # Registration
│   └── onboarding/   # First-time flow
│
├── (auth)/           # KYC Flow
│   ├── step-1-personal.tsx
│   ├── step-2-documents.tsx
│   ├── step-3-address.tsx
│   └── step-4-review.tsx
│
├── (private)/        # Authenticated
│   ├── index.tsx     # Dashboard
│   ├── cards/        # Cards (5 screens)
│   ├── deposit/      # Deposits (3 screens)
│   ├── withdraw/     # Withdrawals (4 screens)
│   ├── transfer/     # Transfers (3 screens)
│   ├── qr-payments/  # QR Payments (5 screens)
│   ├── p2p/          # P2P (4 screens)
│   ├── virtual-accounts/ # VAs (3 screens)
│   ├── support/      # Support (6 screens)
│   └── profile/      # Profile (8 screens)
│
├── components/       # UI Components
│   ├── shared/       # Reusable
│   ├── cards/        # Card components
│   ├── wallet/       # Wallet components
│   ├── qr-payments/  # QR components
│   └── profile/      # Profile components
│
├── services/         # API Layer (66 files)
├── store/            # Zustand (21 stores)
├── hooks/            # Custom hooks
├── types/            # TypeScript types
├── utils/            # Utilities
└── constants/        # Constants
```

---

## 5. Installation & Setup

### 5.1 Prerequisites

| Software | Version | Link |
|----------|---------|------|
| **Node.js** | 18+ | https://nodejs.org |
| **npm** | 9+ | Included |
| **Expo CLI** | Latest | `npm i -g expo-cli` |

**For iOS:** macOS + Xcode 14+
**For Android:** Android Studio + SDK 33+

### 5.2 Installation Steps

**1. Clone & Install:**
```bash
git clone <repo-url>
cd peyo-pagos-app
npm install
```

**2. Configure Environment:**
```bash
cp .env.example .env
# Edit .env with your credentials
```

**3. Generate Types:**
```bash
npm run db:generate
```

**4. Start Development:**
```bash
npx expo start
# Press 'a' for Android
# Press 'i' for iOS
# Scan QR with Expo Go
```

---

## 6. Environment Variables

### 6.1 Required Variables

```bash
# Supabase
EXPO_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJxxx...
EXPO_PUBLIC_SUPABASE_SERVICE_ROLE_KEY=eyJxxx...

# Bridge.xyz
EXPO_PUBLIC_BRIDGE_API_URL=https://api.bridge.xyz
EXPO_PUBLIC_BRIDGE_API_KEY=test_sk_xxx
EXPO_PUBLIC_BRIDGE_SANDBOX_MODE=true

# Moon API
EXPO_PUBLIC_MOON_API_BASE_URL=https://staging-api.paywithmoon.com
EXPO_PUBLIC_MOON_API_KEY=moon_sk_xxx
EXPO_PUBLIC_MOON_CARD_PRODUCT_ID=xxx

# Backend API (migrating to)
EXPO_PUBLIC_API_URL=http://localhost:3000/api/v1

# App Config
EXPO_PUBLIC_ENV=development
EXPO_PUBLIC_DEBUG=true
```

### 6.2 Environment Setup

**Development:**
- Use test API keys
- Enable debug mode
- Local backend URL

**Staging:**
- Test keys
- Staging backend
- Analytics enabled

**Production:**
- Live API keys
- Production backend
- Debug disabled

---

## 7. Screen Documentation

### 7.1 Public Screens (Unauthenticated)

#### Login Screen
**Route:** `/`
**File:** `app/(public)/index.tsx`

**Features:**
- Email/password login
- Biometric login (if enabled)
- "Remember me" option
- Forgot password link

**Form Fields:**
- Email (required, validated)
- Password (required, 8+ chars)

**Navigation:**
- Success → Dashboard `/`
- Forgot Password → `/forgot-password`
- Sign Up → `/register`

#### Registration Screen
**Route:** `/register`
**File:** `app/(public)/register.tsx`

**Features:**
- New account creation
- Email verification trigger
- Terms acceptance

**Form Fields:**
- Full Name
- Email (unique)
- Password (validated)
- Confirm Password
- Accept Terms (checkbox)

**Password Requirements:**
- Minimum 8 characters
- Uppercase + lowercase
- Number + special char

**Navigation:**
- Success → Email verification
- Cancel → Login

#### Onboarding Flow
**Routes:** `/onboarding/*`
**Folder:** `app/(public)/onboarding/`

**Screens:**
1. **Welcome** - App introduction
2. **Features** - Key features showcase
3. **Permissions** - Required permissions

**Actions:**
- Skip → Login
- Complete → Login

### 7.2 KYC Screens

#### Step 1: Personal Information
**Route:** `/kyc/step-1`
**File:** `app/(auth)/step-1-personal.tsx`

**Form Fields:**
- First Name (required)
- Last Name (required)
- Date of Birth (18+)
- Phone Number (validated)
- Nationality (dropdown)

**Validation:**
- Age: Must be 18+
- Phone: Valid format

**Navigation:**
- Next → Step 2
- Skip → Dashboard (incomplete KYC)

#### Step 2: Document Upload
**Route:** `/kyc/step-2`
**File:** `app/(auth)/step-2-documents.tsx`

**Document Types:**
- Passport
- Driver's License
- National ID

**Required Photos:**
- Front of document
- Back (if applicable)
- Selfie with document

**Features:**
- Camera integration
- Gallery picker
- Image preview
- Upload progress

**Navigation:**
- Next → Step 3
- Back → Step 1

#### Step 3: Address Verification
**Route:** `/kyc/step-3`
**File:** `app/(auth)/step-3-address.tsx`

**Form Fields:**
- Street Address
- City
- State/Province
- Postal Code
- Country

**Additional:**
- Proof of address upload
- Must be < 3 months old

**Navigation:**
- Next → Step 4
- Back → Step 2

#### Step 4: Review & Submit
**Route:** `/kyc/step-4`
**File:** `app/(auth)/step-4-review.tsx`

**Features:**
- Review all information
- Edit any section
- Terms acceptance
- Final submission

**Actions:**
- Edit section → Go back
- Submit → Backend review
- Cancel → Dashboard

**Post-Submission:**
- Pending status shown
- Email sent
- Estimated review time

### 7.3 Wallet Section Screens

#### Dashboard (Home)
**Route:** `/` (private)
**File:** `app/(private)/index.tsx`

**Components:**
1. **Balance Overview**
   - Total balance (all wallets)
   - 24h change percentage
   - Currency selector

2. **Wallet Cards**
   - Solana wallet
   - Base wallet
   - Ethereum wallet
   - Balance + USD value

3. **Recent Transactions**
   - Last 10 transactions
   - Type, amount, status
   - Tap for details

4. **Quick Actions**
   - Send Money
   - Receive Money
   - Buy Crypto
   - Top Up Card

**Navigation:**
- Wallet tap → `/wallet/[id]`
- Send → `/transfer/send`
- Receive → QR modal
- Transaction → `/transactions/[id]`

#### Wallet Details
**Route:** `/wallet/[walletId]`

**Sections:**
1. **Balance Card**
   - Current balance
   - USD equivalent
   - 24h change

2. **Address Section**
   - Full address
   - QR code
   - Copy/Share buttons

3. **Actions**
   - Send
   - Receive
   - History
   - Settings

4. **Transaction History**
   - Filterable list
   - Last 50 transactions
   - Load more

**Transaction Item:**
- Type icon
- Amount
- Timestamp
- Status badge

**Actions:**
- Send → `/transfer/send?wallet=[id]`
- Receive → QR modal
- Copy Address → Clipboard
- Transaction → Details

#### Receive Money
**Route:** `/wallet/[walletId]/receive`

**Components:**
1. **QR Code**
   - Large, centered QR
   - Contains address
   - Save as image

2. **Address Display**
   - Full address
   - Copy button

3. **Share Options**
   - Share via apps
   - Save QR image
   - Print (if available)

4. **Instructions**
   - Chain-specific warning
   - Minimum amount (if any)

**Actions:**
- Copy → Clipboard
- Share → Native sheet
- Save → Photos
- Done → Back

### 7.4 QR Payment Section Screens

#### QR Home
**Route:** `/qr-payments`
**File:** `app/(private)/qr-payments/index.tsx`

**Components:**
1. **Quick Actions**
   - Generate QR
   - Scan QR

2. **Recent Payments**
   - Last 20 payments
   - Status indicators
   - Timestamp

3. **Statistics**
   - Total received
   - Payment count
   - Average amount

**Navigation:**
- Generate → `/qr-payments/generate`
- Scan → `/qr-payments/scan`
- Payment → `/qr-payments/[id]`

#### Generate QR
**Route:** `/qr-payments/generate`
**File:** `app/(private)/qr-payments/generate.tsx`

**Form:**
1. **Amount**
   - Currency selector
   - Amount input
   - Fee display

2. **Wallet Selection**
   - Choose receiver wallet
   - Balance shown

3. **Description** (optional)
   - Payment memo
   - Max 200 chars

4. **Expiration**
   - 15min (default)
   - 30min
   - 1 hour
   - Custom

**Generated QR Contains:**
- Payment ID
- Amount
- Currency
- Wallet address
- Expiration

**Actions:**
- Generate → Create QR
- Share → Share image
- New QR → Reset
- Monitor → Status view

#### Scan QR
**Route:** `/qr-payments/scan`
**File:** `app/(private)/qr-payments/scan.tsx`

**Features:**
1. **Camera View**
   - Full-screen camera
   - QR detection overlay
   - Flash toggle
   - Gallery upload

2. **Auto-Detection**
   - Automatic QR scan
   - Vibration feedback
   - Data parsing

3. **Payment Preview**
   - Amount
   - Recipient
   - Fee breakdown
   - Wallet selector

4. **Confirmation**
   - Review details
   - Biometric auth
   - Execute payment

**Payment Flow:**
1. Scan QR
2. Validate (not expired)
3. Show preview
4. Select source wallet
5. Confirm with biometric
6. Process payment
7. Show receipt

**Error Handling:**
- Invalid QR → Error
- Expired QR → Message
- Low balance → Can't proceed
- Network error → Retry

#### QR Payment Details
**Route:** `/qr-payments/[paymentId]`

**Sections:**
1. **Status Card**
   - Payment status
   - Status icon
   - Timestamp

2. **Amount Details**
   - Amount paid/received
   - Currency
   - Exchange rate
   - Fees

3. **Transaction Info**
   - Transaction ID
   - Blockchain hash
   - Confirmations
   - Block number

4. **Participants**
   - Sender wallet
   - Receiver wallet
   - Description

**Actions:**
- Copy TX ID
- Share receipt
- View on explorer
- Report issue
- Request refund

### 7.5 Profile Section Screens

#### Profile Home
**Route:** `/profile`
**File:** `app/(private)/profile/index.tsx`

**Sections:**
1. **Profile Header**
   - Avatar
   - Name
   - Email
   - KYC badge
   - Edit button

2. **Account**
   - Personal Info
   - Security
   - Biometrics
   - Language

3. **Financial**
   - Address Book
   - Payment Methods
   - Preferences

4. **Support**
   - Help Center
   - Contact Support
   - FAQs

5. **About**
   - App Version
   - Terms
   - Privacy
   - Licenses

6. **Danger Zone**
   - Delete Account

**Navigation:**
- Edit → `/profile/edit`
- Security → `/profile/security`
- Address Book → `/profile/address-book`
- Support → `/support`
- Delete → `/profile/delete-account`

#### Edit Profile
**Route:** `/profile/edit`

**Editable Fields:**
- Profile Picture
- Full Name
- Phone Number
- Preferred Language
- Preferred Currency

**Actions:**
- Save → Update
- Cancel → Discard
- Remove Picture

**Validation:**
- Name: 2-100 chars
- Phone: Valid format

#### Security Settings
**Route:** `/profile/security`

**Sections:**
1. **Password**
   - Change Password
   - Last changed date

2. **Biometric**
   - Enable/Disable toggle
   - Supported types
   - Test button

3. **Two-Factor**
   - Enable/Disable 2FA
   - Setup wizard
   - Recovery codes

4. **Active Sessions**
   - Session list
   - Device info
   - Revoke button

5. **Login History**
   - Recent logins
   - Success/failure
   - IP addresses

#### Address Book
**Route:** `/profile/address-book`

**Features:**
- Saved addresses list
- Add new address
- Edit/Delete
- Use for transfer

**Address Item:**
- Label/Name
- Blockchain
- Address (truncated)
- Last used

**Add/Edit Form:**
- Label (required)
- Blockchain (dropdown)
- Address (validated)
- Notes (optional)

**Actions:**
- Add → Form
- Edit → Update form
- Delete → Confirm
- Use → Transfer screen

#### Account Deletion
**Routes:** `/profile/delete-account/*`

**Step 1: Request**
- Explain process
- What gets deleted
- What's retained
- Waiting period

**Warnings:**
- Cannot be undone
- Balances must be $0
- Pending TXs complete
- Data removed

**Form:**
- Reason (dropdown)
- Feedback (optional)
- Confirm checkbox

**Step 2: Confirm**
- Final confirmation
- Re-enter password
- Biometric verify
- Submit

**Post-Request:**
- Confirmation shown
- Email sent
- Marked for deletion
- Can cancel

---

## 8. Component Library

### 8.1 Shared Components

**Button** (`components/shared/Button.tsx`)
```typescript
<Button
  title="Send"
  onPress={handleSend}
  variant="primary"
  loading={isLoading}
/>
```

**Card** (`components/shared/Card.tsx`)
```typescript
<Card elevated padding="medium">
  <Text>Content</Text>
</Card>
```

**Input** (`components/shared/Input.tsx`)
```typescript
<Input
  label="Email"
  value={email}
  onChangeText={setEmail}
  error={errors.email}
/>
```

### 8.2 Domain Components

**Wallet Components:**
- `WalletCard.tsx` - Wallet summary
- `BalanceDisplay.tsx` - Balance + USD
- `AddressDisplay.tsx` - Address + copy
- `TransactionList.tsx` - TX list

**Card Components:**
- `CardDisplay.tsx` - Visual card
- `CardList.tsx` - Card list
- `CardActions.tsx` - Action buttons
- `TopUpForm.tsx` - Top-up form

---

## 9. State Management

### 9.1 Zustand Stores (21 stores)

**Auth Store:**
```typescript
interface AuthState {
  user: User | null;
  session: Session | null;
  isAuthenticated: boolean;
  login: (email, password) => Promise<void>;
  logout: () => Promise<void>;
}
```

**Wallet Store:**
```typescript
interface WalletState {
  wallets: Wallet[];
  selectedWallet: Wallet | null;
  balances: Record<string, Balance>;
  fetchWallets: () => Promise<void>;
  refreshBalances: () => Promise<void>;
}
```

**Usage:**
```typescript
import { useAuthStore } from '@/store/authStore';

function Component() {
  const { user, logout } = useAuthStore();
  // ...
}
```

---

## 10. Services & API Integration

### 10.1 Service Layer (66 files)

**Categories:**
- **Bridge Services** (9 files) - Financial ops
- **Moon Services** (3 files) - Cards
- **Supabase Services** - Auth & data
- **Wallet Services** - Balance & transfers
- **Payment Services** - QR & P2P

**Example:**
```typescript
// services/walletService.ts
export class WalletService {
  async getWallets(userId: string) {
    const { data } = await supabase
      .from('wallets')
      .select('*')
      .eq('profile_id', userId);
    return data;
  }
}
```

---

## 11. Navigation & Routing

### 11.1 Expo Router

File-based routing:
```typescript
import { router } from 'expo-router';

// Navigate
router.push('/cards/create');

// With params
router.push({
  pathname: '/wallet/[id]',
  params: { id: walletId }
});

// Go back
router.back();
```

---

## 12. Development Workflow

### 12.1 Daily Development

```bash
# Start dev server
npx expo start

# Platform-specific
npm run android
npm run ios

# Clear cache
npx expo start -c
```

### 12.2 Code Quality

```bash
# Linting
npm run lint

# Testing
npm test
```

---

## 13. Build & Deployment

### 13.1 EAS Build

```bash
# Configure
eas login
eas build:configure

# Development build
eas build --platform all --profile development

# Production build
eas build --platform all --profile production
```

### 13.2 Distribution

**Testing:**
- EAS Internal Distribution
- TestFlight (iOS)
- Google Play Internal

**Production:**
- App Store
- Play Store

---

## 14. Testing

```bash
# Run tests
npm test

# Watch mode
npm test -- --watch

# Coverage
npm test -- --coverage
```

---

## 15. Troubleshooting

### Common Issues

**Metro Bundler:**
```bash
npx expo start -c  # Clear cache
rm -rf node_modules && npm install
```

**Build Errors:**
```bash
eas build:configure  # Reconfigure
npx expo-doctor      # Diagnose
```

**Emulator Issues:**
- Restart emulator/simulator
- Check system requirements
- Update SDK tools

---

*Last Updated: 2024-11-21*
*Version: 52.0.75*
