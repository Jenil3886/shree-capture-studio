import { createContext, useContext } from 'react';
import type { EstimateDraft } from '../features/estimates/estimateDraft';
import type { StudioData } from '../types/model';
import {
  type LegacyEstimateDraft,
  type Command,
  type CommandResult,
} from './workspaceContracts';

export const StudioContext = createContext<{
  total?: number;
  centralizedBusinessSettings?: boolean;
  data: StudioData;
  recordsPending?: boolean;
  legacyEstimateDrafts: Map<string, LegacyEstimateDraft>;
  estimateDrafts: Map<string, EstimateDraft>;
  draftOwner?: string;
  verified: boolean;
  role: 'owner' | 'manager' | 'editor' | 'custom';
  saving: boolean;
  error: string;
  clearError: () => void;
  refresh: () => void;
  run: (command: Command) => Promise<CommandResult | undefined>;
} | null>(null);

export function useStudioFeedback() {
  return useContext(StudioContext);
}

export function useStudio() {
  const s = useStudioFeedback();
  if (!s) throw new Error('Studio data is unavailable');
  return s;
}

export {
  type Command,
  type CommandResult,
  type WorkspaceRecords,
  type LegacyEstimateDraft,
} from './workspaceContracts';
