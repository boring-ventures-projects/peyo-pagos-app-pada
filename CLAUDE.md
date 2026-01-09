# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Peyo Pagos is a React Native fintech mobile application built with Expo SDK 53. It provides cryptocurrency wallet management, virtual banking accounts, and card payment services.

## Essential Commands

### Development
```bash
# Start development server with Expo Go
npx expo start --go

# Start with development client
npx expo start --dev-client

# Platform-specific development
npm run android  # Android emulator/device
npm run ios      # iOS simulator/device
npm run web      # Web browser

# Testing and linting
npm run test     # Run Jest tests in watch mode
npm run lint     # Run ESLint
```

### Build & Deployment
```bash
# Local builds
npx eas build --platform ios --profile development
npx eas build --platform android --profile development

# Production builds
npx eas build --platform all --profile production
```

## Architecture

### Tech Stack
- **Framework**: React Native + Expo
- **Navigation**: Expo Router (file-based routing)
- **State**: Zustand stores
- **Forms**: Formik + Yup
- **Backend**: Supabase (Auth + Database + Storage)
- **API Queries**: TanStack React Query
- **TypeScript**: Strict mode with path aliases (@/*)

### Directory Structure
```
app/
├── (auth)/          # KYC onboarding flow
├── (private)/       # Authenticated user screens
├── (public)/        # Login/register screens
├── components/      # UI components by domain
├── services/        # External API integrations
├── store/          # Zustand state stores
└── types/          # TypeScript definitions
```

### Route Groups
- **(public)**: Unauthenticated routes - login, register, forgot password
- **(auth)**: KYC verification flow - personal info, document upload, address verification
- **(private)**: Main app features - dashboard, cards, wallets, transactions

## Key Services & Integrations

### External APIs
1. **Bridge.xyz**: Virtual accounts, deposits/withdrawals, crypto-fiat rails
2. **Moon API**: Card creation, management, and transactions
3. **Supabase**: Authentication, user data, file storage

### State Stores
- `authStore`: User authentication and session
- `bridgeStore`: Bridge.xyz customer and account data
- `cardStore`: Moon card management
- `virtualAccountStore`: Virtual banking accounts
- `walletBalanceStore`: Cryptocurrency wallet balances

## Environment Variables

Required in `.env`:
```
EXPO_PUBLIC_SUPABASE_URL
EXPO_PUBLIC_SUPABASE_ANON_KEY
EXPO_PUBLIC_SUPABASE_SERVICE_ROLE_KEY
EXPO_PUBLIC_BRIDGE_API_URL
EXPO_PUBLIC_BRIDGE_API_KEY
EXPO_PUBLIC_BRIDGE_SANDBOX_MODE
EXPO_PUBLIC_MOON_API_BASE_URL
EXPO_PUBLIC_MOON_API_KEY
EXPO_PUBLIC_MOON_CARD_PRODUCT_ID
```

## Common Development Tasks

### Adding New Screens
1. Create file in appropriate route group under `app/`
2. Use existing layout patterns from similar screens
3. Import shared components from `app/components/shared/`

### API Integration Pattern
1. Define types in `app/types/[service].types.ts`
2. Create service functions in `app/services/[service].ts`
3. Use React Query hooks in `app/hooks/` for data fetching
4. Update relevant Zustand store if needed

### Component Creation
1. Place in `app/components/[domain]/` based on feature area
2. Use existing theming from `app/constants/Colors.ts`
3. Follow naming convention: `ComponentName.tsx`

### State Management
1. Create/update Zustand store in `app/store/`
2. Use TypeScript interfaces for store shape
3. Implement persist middleware for critical data

## Testing Approach
- Unit tests with Jest and React Native Testing Library
- Test files colocated with components (`*.test.tsx`)
- Mock external services in `__mocks__/` directory

## Important Notes
- Always check `app.config.js` for environment-specific configuration
- Use biometric authentication helpers from `app/utils/biometrics.ts`
- Follow existing error handling patterns with `Alert.alert()`
- Maintain TypeScript strict mode compliance
- No mencionar Bridge o Moon en los textos destinados al usuario final (Pueden mostrarse en logs o warnings solo para devs), cambiar por tiempos de procesamiento de las blockchain o de Peyo si es el caso o si es pertinente  a la descripción.