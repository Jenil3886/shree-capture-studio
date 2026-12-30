import { Button } from '../../../components/ui/controls/Fields';

export function EstimateRowActions({
  label,
  onEdit,
  onDuplicate,
  onMove,
  onRemove,
  first,
  last,
  canDuplicate = true,
}: {
  label: string;
  onEdit: () => void;
  onDuplicate: () => void;
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
  first: boolean;
  last: boolean;
  canDuplicate?: boolean;
}) {
  const actions = [
    { label: 'Duplicate', run: onDuplicate, disabled: !canDuplicate },
    { label: 'Move up', run: () => onMove(-1), disabled: first },
    { label: 'Move down', run: () => onMove(1), disabled: last },
    { label: 'Remove', run: onRemove, disabled: false },
  ];
  return (
    <div className="estimate-row-actions">
      <Button type="button" aria-label={'Edit ' + label} onClick={onEdit}>
        Edit
      </Button>
      <details
        className="estimate-row-menu"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            event.currentTarget.open = false;
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && event.currentTarget.open) {
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary')?.focus();
          }
        }}
      >
        <summary className="btn" aria-label={'More actions for ' + label}>
          •••
        </summary>
        <div>
          {actions.map((action) => (
            <button
              type="button"
              key={action.label}
              disabled={action.disabled}
              onClick={(event) => {
                const menu = event.currentTarget.closest('details');
                if (menu) {
                  menu.open = false;
                  menu.querySelector('summary')?.focus();
                }
                action.run();
              }}
            >
              {action.label}
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}
