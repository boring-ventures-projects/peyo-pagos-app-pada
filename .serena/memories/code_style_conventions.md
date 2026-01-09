# Peyo Pagos Code Style & Conventions

## TypeScript Standards
- **Strict Mode**: Always enabled with comprehensive interfaces
- **Type Definitions**: Located in `app/types/` directory
- **Naming**: PascalCase for components, camelCase for functions/variables
- **Exports**: Use both named and default exports as appropriate

## Component Organization

### File Structure
```
app/components/
├── [domain]/           # Feature-specific components
├── shared/            # Reusable components
└── ThemedComponent.tsx # Extends themed system
```

### Component Patterns
- **Functional Components**: Use React hooks exclusively
- **Props Interface**: Define TypeScript interfaces for all props
- **Theme Integration**: Extend ThemedComponent system for consistency
- **Error Boundaries**: Implement for financial operations

### Naming Conventions
- Components: PascalCase (e.g., `ThemedButton.tsx`)
- Hooks: camelCase starting with "use" (e.g., `useThemeColor.ts`)
- Stores: camelCase ending with "Store" (e.g., `authStore.ts`)
- Services: camelCase ending with "Service" (e.g., `bridgeService.ts`)
- Types: PascalCase ending with "Types" (e.g., `WalletTypes.ts`)

## State Management

### Zustand Stores
- **Location**: `app/store/` directory
- **Pattern**: Functional store creation with TypeScript interfaces
- **Persistence**: Use zustand-persist with AsyncStorage for critical data
- **Actions**: Include both synchronous and asynchronous actions

### React Query
- **Server State**: Use TanStack React Query for API data
- **Mutations**: Implement proper error handling and optimistic updates
- **Cache**: Configure appropriate cache times for financial data

## Styling Standards

### StyleSheet Usage
- **Creation**: Always use `StyleSheet.create()` for performance
- **Theming**: Use `useThemeColor` hook for consistent colors
- **Responsive**: Consider different screen sizes and orientations
- **Platform**: Use Platform-specific styles when necessary

### Color System
- **Theme Colors**: Access via `useThemeColor` hook
- **Brand Colors**: Use predefined brand colors from `Colors.ts`
- **Consistency**: Maintain color consistency across components

## Security Patterns

### Financial Operations
- **Validation**: Validate all financial inputs with proper decimal handling
- **Confirmation**: Implement confirmation flows for monetary transactions
- **Biometric**: Use biometric authentication for sensitive operations
- **Encryption**: Store sensitive data in Expo SecureStore

### Data Handling
- **Persistence**: Use queuedAsyncStorage for performance
- **Session**: Implement session timeouts and automatic logout
- **Logging**: Implement audit trails for compliance

## Error Handling

### Financial App Patterns
- **Transaction Errors**: Provide clear, user-friendly error messages
- **Network Issues**: Handle offline scenarios gracefully
- **Validation**: Client-side validation with server-side verification
- **Recovery**: Implement backup and recovery mechanisms

### React Error Boundaries
- **Critical Paths**: Wrap financial operations in error boundaries
- **User Feedback**: Display helpful error messages
- **Logging**: Log errors for debugging and compliance

## API Integration

### External Services
- **Bridge.xyz**: Fiat-crypto conversions and banking integration
- **Moon Pay**: Card provisioning and management
- **Supabase**: Authentication and database operations

### Pattern
1. Define types in `app/types/[service].types.ts`
2. Create service functions in `app/services/[service].ts`
3. Use React Query hooks for data fetching
4. Update relevant Zustand store if needed

## Performance Considerations

### Mobile Optimization
- **Bundle Size**: Monitor and optimize JavaScript bundle size
- **Memory**: Proper cleanup of subscriptions and listeners
- **Rendering**: Use React.memo and useMemo for expensive operations
- **Navigation**: Implement proper deep linking and state persistence

### AsyncStorage
- **Queue System**: Use queuedAsyncStorage to prevent race conditions
- **Batching**: Batch operations when possible
- **Error Handling**: Implement proper error recovery

## Documentation Standards

### Code Comments
- **Complex Logic**: Document financial calculations and business rules
- **API Integrations**: Document external service integrations
- **Security**: Document security considerations and requirements
- **Performance**: Document performance optimizations

### Type Documentation
- **Interfaces**: Use JSDoc comments for complex type definitions
- **Enums**: Document enum values and their meanings
- **Utility Types**: Document reusable type utilities

## Testing Approach

### Unit Testing
- **Jest**: Use Jest with React Native Testing Library
- **Coverage**: Focus on critical financial operations
- **Mocking**: Mock external services and async operations
- **Location**: Colocate test files with components (`*.test.tsx`)

### Integration Testing
- **API**: Test external service integrations
- **State**: Test state management and persistence
- **Navigation**: Test routing and deep linking
- **Forms**: Test form validation and submission