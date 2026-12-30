import { useAccount } from '../../auth/account';

// Overlay only the signed-in member's verified identity. Roster edits still use the member record.
export function useCurrentMember() {
  const { session } = useAccount();
  return (m: { id: string; name: string; photo?: string }) =>
    session.memberId === m.id
      ? { name: session.name || m.name, photo: session.photo ?? m.photo }
      : m;
}
