import { type Plan } from '../iam/components/MemberRoles';
import { type RefObject } from 'react';

export const types = ['Internal', 'Freelancer', 'External collaborator'];

type Period = { from: string; to: string };

export type Person = {
  id: string;
  name: string;
  photo?: string;
  phone: string;
  email: string;
  type: string;
  studioRole?: string;
  skillLabels?: string[];
  roles: string[];
  skills: string[];
  active: boolean;
};

export type Account = {
  email: string;
  role: string;
  roleName?: string;
  memberId?: string;
  accessRoleId?: string;
  status?: string;
};

export type MemberInvitation = {
  accessRoleId?: string;
  id: string;
  email: string;
  role: string;
  roleName?: string;
  status: string;
  delivery?: string;
  expiresAt: string;
};

export type Profile = Person & {
  responsibilities?: Plan;
  unavailable: Period[];
  joined: string;
  revision: number;
  notes?: string;
  editorSlot?: boolean;
  canEnableEditor?: boolean;
  account?: Account;
  invitation?: MemberInvitation;
  day: string;
  rosterName: string;
  ambiguous: boolean;
  work: {
    assignmentId?: string;
    reserved?: boolean;
    id: string;
    title: string;
    description: string;
    kind: string;
    date: string;
    end: string;
    closed: boolean;
  }[];
};

export type LeaveGuard = RefObject<((leave: () => void) => void) | null>;
