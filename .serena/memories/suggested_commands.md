# Peyo Pagos Development Commands

## Essential Development Commands

### Start Development
```bash
# Start development server with Expo Go
npx expo start --go

# Start with development client
npx expo start --dev-client

# Platform-specific development
npm run android  # Android emulator/device
npm run ios      # iOS simulator/device
npm run web      # Web browser
```

### Code Quality & Testing
```bash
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

### Project Management
```bash
# Reset project (clean state)
npm run reset-project

# Install dependencies
npm install
```

### System Commands (macOS)
```bash
# File operations
ls -la           # List files with details
find . -name "*.ts" -type f  # Find TypeScript files
grep -r "pattern" .          # Search in files
cd /path/to/directory        # Change directory

# Git operations
git status       # Check repository status
git log --oneline -10        # Recent commits
git diff         # Show changes
git add .        # Stage all changes
git commit -m "message"      # Commit changes
```

## Task Completion Workflow

After completing development tasks, run these commands in order:

1. **Code Quality Check**
   ```bash
   npm run lint
   ```

2. **Run Tests**
   ```bash
   npm run test
   ```

3. **Build Verification** (if needed)
   ```bash
   npx expo start
   ```

## Development Guidelines

### When Working with Code
- Always use TypeScript strict mode
- Follow functional component patterns
- Implement proper error boundaries for financial operations
- Use proper decimal arithmetic for financial calculations
- Maintain security patterns for sensitive operations

### File Organization
- Prefer editing existing files over creating new ones
- Use established architectural patterns
- Follow feature-specific component prefixes
- Place components in appropriate domain directories

### Testing & Deployment
- Test on both iOS and Android platforms
- Consider offline scenarios and network connectivity
- Implement proper logging for debugging
- Maintain regulatory compliance requirements