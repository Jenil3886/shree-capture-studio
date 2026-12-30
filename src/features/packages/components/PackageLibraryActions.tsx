import { useConfirmation } from '../../../app/providers/confirmation';
import { useAccount } from '../../auth/account';
import { useId, useState, type ReactNode, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import WorkspaceIcon, {
  type WorkspaceIconName,
} from '../../../components/ui/WorkspaceIcon';
import { Popup } from '../../../components/ui/controls/Popup';
import { Button } from '../../../components/ui/controls/Fields';
import { Text } from '../../estimates/components/StructuredFields';
import { samplePdf } from '../samplePackages';
import {
  type PackageActionRecord,
  packagePath,
  estimatePath,
} from '../packageNavigation';
import { usePackageWrite } from '../hooks/usePackageRequests';

export function PackageActions({
  link,
  name,
  message,
  quotation,
  feedback,
}: {
  link: string;
  name: string;
  message?: string;
  quotation?: { tools: ReactNode; withdraw?: () => void };
  feedback: (text: string) => void;
}) {
  const [text, setText] = useState(
    () =>
      message ||
      'Hello, here is the Shree Capture photography quotation for {name}.\n{link}',
  );
  const resolved = text.replaceAll('{name}', name).replaceAll('{link}', link);
  const shareText = [
    resolved,
    !resolved.includes(name) && name,
    !resolved.includes(link) && link,
  ]
    .filter(Boolean)
    .join('\n');
  return (
    <>
      <Button
        type="button"
        className={quotation ? 'btn primary' : 'btn'}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            feedback('Link copied.');
          } catch {
            feedback('Copy the address from Open share link.');
          }
        }}
      >
        {quotation ? 'Copy Link' : 'Copy Share Link'}
      </Button>
      <a
        className="btn"
        href={'https://wa.me/?text=' + encodeURIComponent(shareText)}
        target="_blank"
        rel="noreferrer"
      >
        Share on WhatsApp
      </a>
      {quotation?.tools}
      <details className="package-message-editor">
        <summary>
          {quotation ? 'Link options' : 'Edit WhatsApp message'}
        </summary>
        <div className="stack">
          <div className="flex flex-wrap gap-2">
            <a className="btn" href={link} target="_blank" rel="noreferrer">
              Open share link
            </a>
            {quotation?.withdraw && (
              <Button className="btn text-danger" onClick={quotation.withdraw}>
                Withdraw link
              </Button>
            )}
          </div>

          <Text
            label="WhatsApp message"
            value={text}
            change={setText}
            multiline
          />
        </div>
      </details>
    </>
  );
}

export function PackageActionLink({
  to,
  icon,
  children,
}: {
  to: string;
  icon: WorkspaceIconName;
  children: string;
}) {
  return (
    <Link className="btn package-action" to={to}>
      <WorkspaceIcon name={icon} className="size-4" />
      {children}
    </Link>
  );
}

function PackageTooltip({
  text,
  children,
}: {
  text: string;
  children: (descriptionId: string) => ReactNode;
}) {
  const id = useId();
  const [dismissed, setDismissed] = useState(false);
  return (
    <div
      className="package-tooltip"
      onPointerEnter={() => setDismissed(false)}
      onFocus={() => setDismissed(false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setDismissed(true);
      }}
    >
      {children(id)}
      <span
        id={id}
        role="tooltip"
        className="package-tooltip-text"
        data-dismissed={dismissed || undefined}
      >
        {text}
      </span>
    </div>
  );
}

export function PackageQuickActions({
  item,
  pdf,
  archived,
  preview,
}: {
  item: PackageActionRecord;
  pdf: boolean;
  archived: boolean;
  preview: (item: PackageActionRecord) => void;
}) {
  return (
    <>
      {!archived && (
        <PackageTooltip text="Edit package">
          {(id) => (
            <Link
              to={packagePath(item.id, '&edit=1')}
              className="package-icon-button"
              aria-label="Edit"
              aria-describedby={id}
            >
              <WorkspaceIcon name="edit" className="size-4" />
            </Link>
          )}
        </PackageTooltip>
      )}
      {pdf && (
        <>
          <PackageTooltip text="Preview Quotation">
            {(id) => (
              <Button
                className="package-icon-button"
                aria-label="Preview Quotation"
                aria-describedby={id}
                onClick={() => preview(item)}
              >
                <WorkspaceIcon name="eye" className="size-4" />
              </Button>
            )}
          </PackageTooltip>
        </>
      )}
      {!archived && (
        <PackageTooltip text="Share Package">
          {(id) => (
            <Link
              replace
              preventScrollReset
              aria-haspopup="dialog"
              to={packagePath(item.id, '&view=share')}
              className="package-icon-button"
              aria-label="Share Package"
              aria-describedby={id}
            >
              <WorkspaceIcon name="share" className="size-4" />
            </Link>
          )}
        </PackageTooltip>
      )}
    </>
  );
}

export function PackageMenu({
  item,
  owner,
  archived,
  libraryActions,
  done,
  onArchived,
}: {
  item: PackageActionRecord;
  owner: boolean;
  archived: boolean;
  libraryActions?: { pdf: boolean; conversionEnabled: boolean };
  done: (id: string) => void;
  onArchived: () => void;
}) {
  const { busy, write } = usePackageWrite();
  const { notify } = useAccount();
  const confirm = useConfirmation();

  function run(action: 'duplicate' | 'archive') {
    const update = () =>
      write(
        '/' + item.id + '/actions',
        { action, revision: item.revision, version: item.version },
        (id) => {
          notify({
            kind: 'success',
            text:
              action === 'archive'
                ? 'Package archived.'
                : 'Package duplicated.',
          });
          if (action === 'archive') onArchived();
          else done(id);
        },
        true,
      );
    if (action === 'archive') {
      confirm({
        title: 'Archive package?',
        description:
          'The package will be removed from the active library and website. Its share links will stop working. Studio keeps its version history.',
        danger: true,
        confirmLabel: 'Archive package',
        busyLabel: 'Archiving package…',
        details: [{ label: 'Package', value: item.name }],
        onConfirm: update,
      });
    } else {
      void update().catch((error: Error) =>
        notify({ kind: 'error', text: error.message }),
      );
    }
  }

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        'a, button:not(:disabled)',
      ),
    );
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next = {
      ArrowDown: (index + 1) % items.length,
      ArrowUp: (index - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    items[next]?.focus();
  }

  return (
    <PackageTooltip text="More actions">
      {(descriptionId) => (
        <Popup
          className="package-icon-button"
          align="end"
          aria-label={'More actions for ' + item.name}
          aria-describedby={descriptionId}
          trigger={<WorkspaceIcon name="more" className="size-[18px]" />}
          disabled={busy}
        >
          {(close) => (
            <div className="package-menu" onKeyDown={moveFocus}>
              {libraryActions?.pdf && (
                <a
                  data-initial-focus
                  href={samplePdf(item.id, item.version) + '?download=1'}
                  target="_blank"
                  rel="noreferrer"
                  onClick={close}
                >
                  Download PDF
                </a>
              )}
              {!archived && libraryActions?.conversionEnabled && (
                <Link to={estimatePath(item.id, item.version)} onClick={close}>
                  Create Client Estimate
                </Link>
              )}
              <button
                type="button"
                data-initial-focus={libraryActions?.pdf ? undefined : true}
                onClick={() => {
                  close();
                  run('duplicate');
                }}
              >
                Duplicate
              </button>
              {owner && !archived && (
                <Link
                  to={packagePath(item.id, '&view=website')}
                  onClick={close}
                >
                  Website Visibility
                </Link>
              )}
              <Link to={packagePath(item.id, '&view=history')} onClick={close}>
                Version History
              </Link>
              {owner && !archived && (
                <button
                  type="button"
                  className="package-menu-archive text-danger"
                  onClick={() => {
                    close();
                    run('archive');
                  }}
                >
                  Archive
                </button>
              )}
            </div>
          )}
        </Popup>
      )}
    </PackageTooltip>
  );
}
