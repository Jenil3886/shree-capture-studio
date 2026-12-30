import ConfirmationDialog from '../feedback/ConfirmationDialog';
import { discardConfirmation } from '../../app/providers/confirmation';
import WorkspaceIcon, {
  iconForAction,
  iconForLabel,
  type WorkspaceIconName,
} from './WorkspaceIcon';
import { ContextIcon, PageTitle } from './ContextIcon';
import { studioModule, studioStatus, type ContextTone } from '../../app/layouts/studioContext';
import { snapshotFields, useBackdropDismiss } from './controls/overlay';
import { Button } from './controls/Fields';
import {
  cloneElement,
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  useId,
  useRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { useStudioFeedback } from '../../store/store';
import { Link, useLocation } from 'react-router-dom';

function SemanticIcon({
  label,
  className,
}: {
  label: string;
  className: string;
}) {
  const name = iconForLabel(label);
  return name ? <WorkspaceIcon name={name} className={className} /> : null;
}

export function Heading({
  title,
  eyebrow,
  actions,
}: {
  title: string;
  eyebrow?: string;
  actions?: ReactNode;
}) {
  const module = studioModule(useLocation().pathname);
  return (
    <header className="page-heading flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <PageTitle icon={module?.icon ?? iconForLabel(title)}>
          {title}
        </PageTitle>
      </div>
      {actions && <div className="actions">{actions}</div>}
    </header>
  );
}
export function Action({
  to,
  children,
  primary = false,
}: {
  to: string;
  children: ReactNode;
  primary?: boolean;
}) {
  const label = typeof children === 'string' ? children : '';
  const icon = iconForAction(label) ?? iconForLabel(to + ' ' + label);
  return (
    <Link className={primary ? 'btn primary' : 'btn'} to={to}>
      {icon && <WorkspaceIcon name={icon} className="h-4 w-4 shrink-0" />}
      {children}
    </Link>
  );
}
export function Panel({
  className = '',
  id,
  title,
  children,
  action,
  tone,
  icon,
}: {
  title?: string;
  tone?: ContextTone;
  icon?: WorkspaceIconName;
  id?: string;
  className?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  const headingIcon = icon ?? iconForLabel(title);
  return (
    <section
      id={id}
      className={'panel stack ' + (tone ? 'context-panel' : '') + className}
      data-tone={tone}
    >
      {(title || action) && (
        <header className="studio-panel-header">
          {title && (
            <h2 className="studio-icon-heading">
              {headingIcon &&
                (tone ? (
                  <ContextIcon icon={headingIcon} />
                ) : (
                  <WorkspaceIcon
                    name={headingIcon}
                    className="context-glyph size-[18px] shrink-0"
                  />
                ))}
              {title}
            </h2>
          )}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
export function FormField({
  label,
  children,
  error,
  description,
}: {
  label: string;
  children: ReactElement<{
    id?: string;
    'aria-invalid'?: boolean;
    'aria-describedby'?: string;
    required?: boolean;
  }>;
  error?: string;
  description?: string;
}) {
  const generated = useId();
  const id = children.props.id ?? generated;
  return (
    <div className="studio-field grid gap-1 text-sm font-medium">
      <div className="flex items-baseline">
        <label htmlFor={id} className="field-label-with-icon">
          {label}
        </label>
        {children.props.required && (
          <span className="ml-1 text-muted" aria-hidden="true">
            *
          </span>
        )}
      </div>
      {cloneElement(children, {
        id,
        'aria-invalid': error ? true : children.props['aria-invalid'],
        'aria-describedby':
          [
            children.props['aria-describedby'],
            description && id + '-description',
            children.props.required && id + '-required',
            error && id + '-error',
          ]
            .filter(Boolean)
            .join(' ') || undefined,
      })}
      {children.props.required && (
        <span id={id + '-required'} className="sr-only">
          Required.
        </span>
      )}
      {description && (
        <p id={id + '-description'} className="text-muted">
          {description}
        </p>
      )}
      {error && (
        <p id={id + '-error'} className="text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
export { FormField as Field };

export function Metric({
  title,
  value,
  detail,
}: {
  title: string;
  value: ReactNode;
  detail?: string;
}) {
  return (
    <div className="panel">
      <p className="eyebrow studio-icon-heading">
        <SemanticIcon label={title} className="h-4 w-4 shrink-0 text-muted" />
        {title}
      </p>
      <p className="font-sans text-2xl font-semibold tabular-nums">{value}</p>
      {detail && <p className="quiet text-xs">{detail}</p>}
    </div>
  );
}
export function Rows({
  head,
  rows,
  filtered = false,
  emptyLabel = 'No records yet.',
}: {
  head: string[];
  rows: ReactNode[][];
  filtered?: boolean;
  emptyLabel?: string;
}) {
  const numeric = (label: string) =>
    /amount|balance|outstanding|paid|payable|total|agreed|received|remaining|profit|cost|^due$/i.test(
      label,
    );

  return rows.length ? (
    <div className="record-list overflow-x-auto">
      <table className="w-full border-collapse text-left" role="table">
        <thead className="hidden text-xs md:table-header-group" role="rowgroup">
          <tr role="row">
            {head.map((h) => (
              <th
                key={h}
                role="columnheader"
                scope="col"
                className={'px-3 py-3 ' + (numeric(h) ? 'md:text-right' : '')}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="grid gap-3 md:table-row-group" role="rowgroup">
          {rows.map((row, i) => (
            <tr
              key={i}
              role="row"
              className="grid gap-1 rounded-sm border border-line p-3 md:table-row md:border-x-0 md:border-t-0"
            >
              {row.map((cell, j) => (
                <td
                  key={j}
                  role="cell"
                  data-record-column={
                    j === 0
                      ? 'primary'
                      : numeric(head[j])
                        ? 'numeric'
                        : head[j] === 'Status'
                          ? 'status'
                          : undefined
                  }
                  className={
                    'md:px-3 md:py-3 ' +
                    (numeric(head[j]) ? 'tabular-nums md:text-right' : '')
                  }
                >
                  {j > 0 && (
                    <span className="mr-2 text-xs text-muted md:hidden">
                      {head[j]}
                    </span>
                  )}
                  {head[j] === 'Status' && typeof cell === 'string' ? (
                    <StatusBadge>{cell}</StatusBadge>
                  ) : (
                    cell
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <div className="empty-state record-empty" role="status">
      <ContextIcon icon={filtered ? 'search' : 'inbox'} />
      <div>
        <p className="font-semibold">
          {filtered ? 'No matching records' : emptyLabel}
        </p>
        <p className="quiet text-sm">
          {filtered
            ? 'Try a different search or clear the filters.'
            : 'New records will appear here when added.'}
        </p>
      </div>
    </div>
  );
}
const DismissDialog = createContext<(() => void) | null>(null);
const dialogSizes = {
  short: 'studio-dialog-short',
  default: 'studio-dialog-default',
  wide: 'studio-dialog-wide',
  workspace: 'studio-dialog-workspace',
} as const;

export function DialogActions({
  children,
  cancel = 'Cancel',
}: {
  children?: ReactNode;
  cancel?: string;
}) {
  const dismiss = useContext(DismissDialog);
  return (
    <div className="dialog-actions">
      <Button type="button" onClick={() => dismiss?.()}>
        {cancel}
      </Button>
      {children}
    </div>
  );
}

export function Dialog({
  title,
  subtitle,
  onClose,
  children,
  size = 'short',
  busy = false,
  busyLabel = 'Saving…',
  dirty,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  size?: keyof typeof dialogSizes;
  busy?: boolean;
  busyLabel?: string;
  dirty?: boolean;
}) {
  const studio = useStudioFeedback();
  const saving = busy || Boolean(studio?.saving);
  const ref = useRef<HTMLDialogElement>(null);
  const initial = useRef('');
  const opener = useRef<HTMLElement | null>(null);
  const lastFocused = useRef<HTMLElement | null>(null);
  const [confirm, setConfirm] = useState(false);
  const discarded = useRef(false);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const trigger = document.activeElement;
    opener.current = trigger instanceof HTMLElement ? trigger : null;
    initial.current = snapshotFields(dialog);
    dialog.showModal();
    return () => {
      dialog.close();
      // A successful save can unmount the dialog without using requestDismiss.
      // Wait for the commit so a closing child cannot strand focus in its parent.
      queueMicrotask(() => {
        if (dialog.open || !opener.current?.isConnected) return;
        const active = document.activeElement;
        if (!active || active === document.body || dialog.contains(active))
          opener.current.focus({ preventScroll: true });
      });
    };
  }, []);

  function finish() {
    ref.current?.close();
    studio?.clearError();
    onClose();
    if (opener.current?.isConnected)
      opener.current.focus({ preventScroll: true });
  }

  function requestDismiss() {
    const dialog = ref.current;
    if (!dialog || saving || confirm || dialog.querySelector(':popover-open'))
      return;
    if (dirty ?? snapshotFields(dialog) !== initial.current) {
      // Keep the form mounted while the confirmation owns the native modal.
      // Nested top-layer dialogs can disagree with Chrome's pointer hit testing.
      dialog.close();
      setConfirm(true);
    } else finish();
  }

  const backdrop = useBackdropDismiss(requestDismiss);

  return (
    <>
      <dialog
        ref={ref}
        aria-label={title}
        aria-busy={saving || undefined}
        {...backdrop}
        onFocusCapture={(event) => {
          if (
            event.target instanceof HTMLElement &&
            event.target !== event.currentTarget &&
            !event.target.closest('[popover], .dialog-header, .dialog-actions')
          )
            lastFocused.current = event.target;
        }}
        onCancel={(event) => {
          event.preventDefault();
          requestDismiss();
        }}
        className={'studio-dialog ' + dialogSizes[size]}
      >
        <div className="dialog-header">
          <div className="dialog-heading-content">
            {title === 'Confirm Booking' ? (
              <ContextIcon icon="booking" tone="green" />
            ) : (
              <SemanticIcon
                label={title}
                className="context-glyph size-5 shrink-0"
              />
            )}
            <div className="min-w-0">
              <h2 className="dialog-title">{title}</h2>
              {subtitle && <p className="dialog-subtitle">{subtitle}</p>}
            </div>
          </div>
          <Button
            type="button"
            className="btn dialog-close"
            onClick={requestDismiss}
            disabled={saving}
            aria-label="Close"
          >
            ×
          </Button>
        </div>
        {studio?.error && (
          <p className="mb-3 text-danger" role="alert">
            {studio.error}
          </p>
        )}
        {saving && (
          <p className="mb-2 text-muted" role="status">
            {busyLabel}
          </p>
        )}
        <DismissDialog.Provider value={requestDismiss}>
          <fieldset disabled={saving} className="contents">
            {children}
          </fieldset>
        </DismissDialog.Provider>
      </dialog>
      {confirm && (
        <ConfirmationDialog
          onClose={() => {
            setConfirm(false);
            const focus = lastFocused.current;
            queueMicrotask(() => {
              const form = ref.current;
              if (discarded.current || !form?.isConnected || form.open) return;
              form.showModal();
              if (focus?.isConnected) focus.focus({ preventScroll: true });
            });
          }}
          options={{
            ...discardConfirmation,
            title: 'Discard changes?',
            confirmLabel: 'Discard',
            onConfirm: () => {
              discarded.current = true;
              finish();
            },
          }}
        />
      )}
    </>
  );
}
export function StatusBadge({ children }: { children: ReactNode }) {
  const status =
    typeof children === 'string' ? studioStatus(children) : undefined;
  return (
    <span
      className={
        'status-chip ' + (status ? 'context-status' : 'status-neutral')
      }
      data-tone={status?.tone}
    >
      {status && <WorkspaceIcon name={status.icon} />}
      {children}
    </span>
  );
}
export { StatusBadge as Chip };

export function Missing({ label }: { label: string }) {
  return (
    <Panel title={label}>
      <Action to="/dashboard">Back to dashboard</Action>
    </Panel>
  );
}
export function csv(name: string, rows: (string | number)[][]) {
  const escaped = rows
    .map((row) =>
      row
        .map((value) => {
          const text = String(value);
          const safe =
            typeof value === 'string' && /^[=+\-@\t\r]/.test(text)
              ? "'" + text
              : text;
          return '"' + safe.replaceAll('"', '""') + '"';
        })
        .join(','),
    )
    .join('\r\n');
  const url = URL.createObjectURL(
    new Blob(['\ufeff' + escaped], { type: 'text/csv;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = name + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
