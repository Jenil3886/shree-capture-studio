import { useCallback, useState, type ReactNode } from 'react';
import { ConfirmationContext, type Confirmation } from './confirmation';
import ConfirmationDialog from '../../components/feedback/ConfirmationDialog';

export default function ConfirmationProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [options, setOptions] = useState<Confirmation>();
  const open = useCallback(
    (next: Confirmation) => setOptions((current) => current ?? next),
    [],
  );
  return (
    <ConfirmationContext.Provider value={open}>
      {children}
      {options && (
        <ConfirmationDialog
          options={options}
          onClose={() => setOptions(undefined)}
        />
      )}
    </ConfirmationContext.Provider>
  );
}
