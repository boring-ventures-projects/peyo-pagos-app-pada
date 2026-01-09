// Blockchain Explorer URL Generator Utility
// Supports multiple blockchains and their respective explorers

export interface BlockchainExplorerConfig {
  name: string;
  baseUrl: string;
  txPath: string;
  addressPath: string;
  supported: boolean;
}

// Blockchain Explorer Configurations
export const BLOCKCHAIN_EXPLORERS: Record<string, BlockchainExplorerConfig> = {
  ethereum: {
    name: 'Etherscan',
    baseUrl: 'https://etherscan.io',
    txPath: '/tx/',
    addressPath: '/address/',
    supported: true
  },
  polygon: {
    name: 'Polygonscan',
    baseUrl: 'https://polygonscan.com',
    txPath: '/tx/',
    addressPath: '/address/',
    supported: true
  },
  base: {
    name: 'Basescan',
    baseUrl: 'https://basescan.org',
    txPath: '/tx/',
    addressPath: '/address/',
    supported: true
  },
  solana: {
    name: 'Solscan',
    baseUrl: 'https://solscan.io',
    txPath: '/tx/',
    addressPath: '/account/',
    supported: true
  },
  bitcoin: {
    name: 'Blockstream',
    baseUrl: 'https://blockstream.info',
    txPath: '/tx/',
    addressPath: '/address/',
    supported: true
  },
  arbitrum: {
    name: 'Arbiscan',
    baseUrl: 'https://arbiscan.io',
    txPath: '/tx/',
    addressPath: '/address/',
    supported: true
  },
  optimism: {
    name: 'Optimistic Etherscan',
    baseUrl: 'https://optimistic.etherscan.io',
    txPath: '/tx/',
    addressPath: '/address/',
    supported: true
  },
  avalanche: {
    name: 'Snowtrace',
    baseUrl: 'https://snowtrace.io',
    txPath: '/tx/',
    addressPath: '/address/',
    supported: true
  },
  bsc: {
    name: 'BscScan',
    baseUrl: 'https://bscscan.com',
    txPath: '/tx/',
    addressPath: '/address/',
    supported: true
  }
};

/**
 * Generate blockchain explorer URL for a transaction
 * @param chain - Blockchain name (e.g., 'ethereum', 'solana', 'base')
 * @param txHash - Transaction hash/ID
 * @returns Explorer URL or null if chain not supported
 */
export function generateTransactionUrl(chain: string, txHash: string): string | null {
  if (!chain || !txHash) {
    return null;
  }

  const normalizedChain = chain.toLowerCase().trim();
  const explorer = BLOCKCHAIN_EXPLORERS[normalizedChain];

  if (!explorer || !explorer.supported) {
    console.warn(`Blockchain explorer not supported for chain: ${chain}`);
    return null;
  }

  return `${explorer.baseUrl}${explorer.txPath}${txHash}`;
}

/**
 * Generate blockchain explorer URL for an address
 * @param chain - Blockchain name (e.g., 'ethereum', 'solana', 'base')
 * @param address - Wallet/contract address
 * @returns Explorer URL or null if chain not supported
 */
export function generateAddressUrl(chain: string, address: string): string | null {
  if (!chain || !address) {
    return null;
  }

  const normalizedChain = chain.toLowerCase().trim();
  const explorer = BLOCKCHAIN_EXPLORERS[normalizedChain];

  if (!explorer || !explorer.supported) {
    console.warn(`Blockchain explorer not supported for chain: ${chain}`);
    return null;
  }

  return `${explorer.baseUrl}${explorer.addressPath}${address}`;
}

/**
 * Get explorer name for a blockchain
 * @param chain - Blockchain name
 * @returns Explorer name or 'Unknown Explorer'
 */
export function getExplorerName(chain: string): string {
  if (!chain) {
    return 'Unknown Explorer';
  }

  const normalizedChain = chain.toLowerCase().trim();
  const explorer = BLOCKCHAIN_EXPLORERS[normalizedChain];

  return explorer?.name || 'Unknown Explorer';
}

/**
 * Check if a blockchain is supported for explorer links
 * @param chain - Blockchain name
 * @returns true if supported, false otherwise
 */
export function isChainSupported(chain: string): boolean {
  if (!chain) {
    return false;
  }

  const normalizedChain = chain.toLowerCase().trim();
  const explorer = BLOCKCHAIN_EXPLORERS[normalizedChain];

  return explorer?.supported || false;
}

/**
 * Get supported blockchain chains
 * @returns Array of supported blockchain names
 */
export function getSupportedChains(): string[] {
  return Object.keys(BLOCKCHAIN_EXPLORERS).filter(
    chain => BLOCKCHAIN_EXPLORERS[chain].supported
  );
}

/**
 * Generate Bridge.xyz dashboard receipt URL
 * @deprecated Use receipt.url from Bridge API response instead
 * Bridge API already provides the actual receipt URL in response.receipt.url
 * @param transferId - Bridge transfer ID
 * @param isSandbox - Whether to use sandbox environment
 * @returns Bridge dashboard URL
 */
export function generateBridgeReceiptUrl(transferId: string, isSandbox: boolean = false): string | null {
  console.warn('generateBridgeReceiptUrl is deprecated. Use receipt.url from Bridge API response instead.');
  
  if (!transferId) {
    return null;
  }

  const baseUrl = isSandbox 
    ? 'https://dashboard.sandbox.bridge.xyz'
    : 'https://dashboard.bridge.xyz';

  return `${baseUrl}/transfers/${transferId}`;
}

/**
 * Generate Bridge.xyz liquidation dashboard URL
 * @deprecated Use receipt.url from Bridge API response instead
 * Bridge API provides the actual receipt URL in drain response.receipt.url
 * @param liquidationId - Bridge liquidation address ID or drain ID
 * @param isSandbox - Whether to use sandbox environment
 * @returns Bridge dashboard URL for liquidation
 */
export function generateBridgeLiquidationUrl(liquidationId: string, isSandbox: boolean = false): string | null {
  console.warn('generateBridgeLiquidationUrl is deprecated. Use receipt.url from Bridge API response instead.');
  
  if (!liquidationId) {
    return null;
  }

  const baseUrl = isSandbox 
    ? 'https://dashboard.sandbox.bridge.xyz'
    : 'https://dashboard.bridge.xyz';

  return `${baseUrl}/liquidation-addresses/${liquidationId}`;
}

/**
 * Utility to determine the chain from payment rail information
 * @param sourceRail - Source payment rail
 * @param destRail - Destination payment rail
 * @returns Probable blockchain name or null
 */
export function inferChainFromPaymentRail(sourceRail?: string, destRail?: string): string | null {
  const rails = [sourceRail, destRail].filter(Boolean).join(' ').toLowerCase();

  if (rails.includes('solana')) return 'solana';
  if (rails.includes('base')) return 'base';
  if (rails.includes('polygon')) return 'polygon';
  if (rails.includes('ethereum')) return 'ethereum';
  if (rails.includes('bitcoin')) return 'bitcoin';
  if (rails.includes('arbitrum')) return 'arbitrum';
  if (rails.includes('optimism')) return 'optimism';
  if (rails.includes('avalanche')) return 'avalanche';
  if (rails.includes('bsc') || rails.includes('binance')) return 'bsc';

  // If contains crypto or wallet but no specific chain, default to Ethereum
  if (rails.includes('crypto') || rails.includes('wallet')) {
    return 'ethereum';
  }

  return null;
}

/**
 * Generate multiple explorer links for cross-chain transactions
 * @param sourceChain - Source blockchain
 * @param destChain - Destination blockchain
 * @param sourceTxHash - Source transaction hash
 * @param destTxHash - Destination transaction hash
 * @returns Object with source and destination explorer links
 */
export function generateCrossChainExplorerUrls(
  sourceChain?: string,
  destChain?: string,
  sourceTxHash?: string,
  destTxHash?: string
): {
  source: { chain: string; url: string; explorerName: string } | null;
  destination: { chain: string; url: string; explorerName: string } | null;
} {
  const result = {
    source: null as { chain: string; url: string; explorerName: string } | null,
    destination: null as { chain: string; url: string; explorerName: string } | null
  };

  if (sourceChain && sourceTxHash) {
    const sourceUrl = generateTransactionUrl(sourceChain, sourceTxHash);
    if (sourceUrl) {
      result.source = {
        chain: sourceChain,
        url: sourceUrl,
        explorerName: getExplorerName(sourceChain)
      };
    }
  }

  if (destChain && destTxHash) {
    const destUrl = generateTransactionUrl(destChain, destTxHash);
    if (destUrl) {
      result.destination = {
        chain: destChain,
        url: destUrl,
        explorerName: getExplorerName(destChain)
      };
    }
  }

  return result;
}