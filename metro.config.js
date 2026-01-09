const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Configure alias for TypeScript path mapping
config.resolver.alias = {
  '@': '.',
};

// Enable package exports for better module resolution
config.resolver.unstable_enablePackageExports = true;

// Disable package exports resolution for problematic packages
config.resolver.unstable_conditionNames = ['browser', 'require', 'react-native'];

// Ignore Prisma generated files from bundling
// Use proper regex escaping for Windows paths
const prismaPath = path.resolve(__dirname, 'app', 'generated', 'prisma').replace(/\\/g, '\\\\');
config.resolver.blockList = [
  // Block Prisma runtime files
  new RegExp(`${prismaPath}[\\\\/]runtime[\\\\/].*\\.d\\.ts$`),
  new RegExp(`${prismaPath}[\\\\/]runtime[\\\\/].*`),
  // Block Prisma client files if needed
  new RegExp(`${prismaPath}[\\\\/].*`),
];

// Explicitly exclude .d.ts files from transformation
config.resolver.sourceExts = config.resolver.sourceExts.filter(ext => ext !== 'd.ts');

module.exports = config;