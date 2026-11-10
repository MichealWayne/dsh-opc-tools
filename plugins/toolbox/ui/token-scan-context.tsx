import { createContext, useContext, type ReactNode } from 'react';
import type { TokenScanOptions, TokenScanResult } from '../src/logic/token-report';

export type TokenScan = (options: TokenScanOptions) => Promise<TokenScanResult>;

const TokenScanContext = createContext<TokenScan | undefined>(undefined);

export function TokenScanProvider({ scan, children }: { scan: TokenScan; children: ReactNode }) {
  return <TokenScanContext.Provider value={scan}>{children}</TokenScanContext.Provider>;
}

export function useTokenScan(): TokenScan | undefined {
  return useContext(TokenScanContext);
}
