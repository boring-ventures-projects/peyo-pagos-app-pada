# Peyo Pagos - Mobile Crypto-Financial App

## Project Purpose
Peyo Pagos is a comprehensive crypto-financial mobile application built for the Bolivian and Latin American markets. It serves as a crypto-to-fiat bridge with traditional banking integration, debit card services, and international payment capabilities, operating under strict financial regulations and compliance requirements.

## Technology Stack

### Mobile Development
- React Native 0.79.5 with Expo SDK 53
- Expo Router 5.1.4 for file-based navigation
- TypeScript 5.3.3 with strict mode
- React 19.0.0 with functional components and hooks

### State Management & Data
- Zustand 5.0.3 for global state management
- TanStack React Query 5.83.0 for server state
- Supabase 2.49.8 for authentication, database, and real-time features
- AsyncStorage 2.1.2 for local persistence
- Expo SecureStore 14.2.3 for sensitive data

### Financial & Crypto Integrations
- Bridge.xyz API for US/EU fiat-crypto bridges
- Solana Web3.js for blockchain operations (USDC, EURC, SOL)
- Manteca API for Latin America payment rails
- Conduit Pay for additional payment methods

### UI/UX & Forms
- Expo Vector Icons 14.0.2 for iconography
- React Native SVG 15.11.2 for custom graphics
- React Native Reanimated 3.17.4 for animations
- Formik 2.4.6 + Yup 1.6.1 for form handling and validation
- Custom themed component system (light/dark/auto modes)

## Directory Structure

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

## Key Features
- Cryptocurrency wallet management
- Virtual banking accounts (USD, EUR)
- Debit card provisioning and management
- P2P payments and transfers
- QR code payments
- KYC verification workflow
- Real-time transaction monitoring
- Multi-language support (Spanish/English)
- Biometric authentication
- Theme system (light/dark/auto)

## External Integrations
- Bridge.xyz for fiat-crypto conversions
- Moon Pay for debit card services
- Supabase for backend services
- Administrative Next.js dashboard for compliance and management

## Development Environment
- Platform: darwin (macOS)
- Node.js with npm package management
- Expo development tools
- TypeScript strict mode compilation
- ESLint for code quality