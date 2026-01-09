# Blockchain Network Logos

This directory should contain the logo images for various blockchain networks used in the withdrawal methods screen.

## Required Logo Files

The following logo files are needed to replace the text icons in the withdrawal methods:

1. **stellar-logo.png** - Logo for Stellar blockchain network
2. **polygon-logo.png** - Logo for Polygon blockchain network  
3. **ethereum-logo.png** - Logo for Ethereum blockchain network
4. **arbitrum-logo.png** - Logo for Arbitrum blockchain network
5. **base-logo.png** - Logo for Base blockchain network

## Image Specifications

- **Format**: PNG with transparent background preferred
- **Size**: 48x48 pixels (to match the existing iconImage implementation)
- **Style**: Official network logos with good visibility on dark backgrounds
- **Quality**: High resolution for crisp display on all devices

## Usage

Once the logo files are added to this directory, uncomment the respective `iconImage` lines in the withdrawal method configuration located at:
`/app/(private)/withdraw/withdrawal-method.tsx`

For example, to enable the Stellar logo:
```typescript
{
  id: "stellar",
  title: "Stellar (USDC)",
  // ... other properties
  iconImage: require("@/assets/blockchain-logos/stellar-logo.png"),
}
```

## Current Status

- ❌ stellar-logo.png - Not added yet
- ❌ polygon-logo.png - Not added yet  
- ❌ ethereum-logo.png - Not added yet
- ❌ arbitrum-logo.png - Not added yet
- ❌ base-logo.png - Not added yet

The withdrawal methods are currently using text icons as fallbacks until the proper logo images are available.