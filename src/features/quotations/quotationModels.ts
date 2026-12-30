import { apiUrl } from '../../services/http/request';
import { studioRequest } from '../../services/http/api';
import { topics } from '../estimates/structuredEstimate';

export type Configuration = {
  legalName?: string;
  taxApproval?: string;
  taxStatement?: string;
  policyApproval?: string;
  approved: boolean;
  studioName: string;
  timezone: string;
  validityDays: number | null;
  requiredTopics: (typeof topics)[number][];
  phone: string;
  whatsapp: string;
  email: string;
  website: string;
  managerIssue: boolean;
  offlineAcceptance: boolean;
};

type Issue = {
  version: number;
  number?: string;
  state: string;
  artifact?: string;
  expiry: string;
  checksum: string;
  pdfChecksum?: string;
  active: boolean;
  sentAt?: string;
  viewedAt?: string;
  milestones: { name: string; amountPaise: number; due: string }[];
};

export type Detail = {
  enabled: boolean;
  authorized: boolean;
  approved: boolean;
  validityDays: number | null;
  offlineEnabled: boolean;
  accepted: boolean;
  issues: Issue[];
  activity: {
    version: number;
    type: string;
    timestamp: string;
    message?: string;
  }[];
  acceptance?: {
    version: number;
    acceptedAt: string;
    method: string;
    actor: string;
  };
};

export const api = <T>(path: string, body?: object, signal?: AbortSignal) =>
  studioRequest<T>('quotations/' + path, body, signal);

export const message = (cause: unknown) =>
  cause instanceof Error ? cause.message : 'Quotation request failed.';

export const time = (value: string) => new Date(value).toLocaleString();

export function archivedDownload(quoteId: string, issue: Issue) {
  return apiUrl(
    '/workspace/quotations/' + quoteId + '/' + issue.version + '/pdf',
  );
}
