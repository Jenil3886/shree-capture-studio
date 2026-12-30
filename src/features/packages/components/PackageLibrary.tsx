import { useState } from 'react';
import { Link } from 'react-router-dom';
import WorkspaceIcon from '../../../components/ui/WorkspaceIcon';
import { Button } from '../../../components/ui/controls/Fields';
import {
  Choice,
  MoneyText,
  Num,
  Text,
} from '../../estimates/components/StructuredFields';
import {
  samplePdf,
  type PackageCategory,
  type PackageLibrary,
} from '../samplePackages';
import { usePackageWrite } from '../hooks/usePackageRequests';
import {
  type PackageActionRecord,
  packagePath,
  estimatePath,
} from '../packageNavigation';
import {
  PackageActionLink,
  PackageQuickActions,
  PackageMenu,
} from './PackageLibraryActions';

export function CategoryEditor({
  library,
  done,
}: {
  library: PackageLibrary;
  done: () => void;
}) {
  const [identity, setIdentity] = useState<PackageCategory>();
  const [name, setName] = useState('');
  const [order, setOrder] = useState(0);
  const { busy, status, write } = usePackageWrite();
  function select(id: string) {
    const entry = library.categories.find((group) => group.id === id);
    setIdentity(entry);
    setName(entry?.name ?? '');
    setOrder(entry?.order ?? 0);
  }
  return (
    <form
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        void write('/categories', { id: identity?.id, name, order }, () => {
          select('');
          done();
        });
      }}
    >
      <Choice
        label="Category to edit"
        value={identity?.id ?? ''}
        choices={[
          ['', 'New category'],
          ...library.categories.map((group) => [group.id, group.name] as const),
        ]}
        change={select}
      />
      {!identity && (
        <Choice
          label="Suggested category"
          value={library.suggestedCategories.includes(name) ? name : ''}
          choices={[
            ['', 'Choose or type a name'],
            ...library.suggestedCategories
              .filter(
                (item) =>
                  !library.categories.some((group) => group.name === item),
              )
              .map((item) => [item, item] as const),
          ]}
          change={setName}
        />
      )}
      <div className="structured-grid">
        <Text label="Category name" required value={name} change={setName} />
        <Num
          label="Display order"
          value={order}
          change={(value) => setOrder(value ?? 0)}
        />
      </div>
      {status && <p role="alert">{status}</p>}
      <div>
        <Button className="btn" type="submit" disabled={busy}>
          Save category
        </Button>
      </div>
    </form>
  );
}

export function PackageToolbar({
  item,
  library,
  canEdit,
  canUse,
  canManageWebsite,
  preview,
}: {
  item: PackageActionRecord;
  library: PackageLibrary;
  canEdit: boolean;
  canUse: boolean;
  canManageWebsite: boolean;
  preview: (item: PackageActionRecord) => void;
}) {
  return (
    <div className="package-toolbar" aria-label={'Actions for ' + item.name}>
      {canEdit && (
        <PackageActionLink to={packagePath(item.id, '&edit=1')} icon="edit">
          Edit
        </PackageActionLink>
      )}
      {library.pdf && (
        <>
          <Button
            className="btn package-action"
            aria-label="Preview Quotation"
            onClick={() => preview(item)}
          >
            <WorkspaceIcon name="eye" className="size-4" />
            Preview Quotation
          </Button>
          <a
            className="btn package-action"
            aria-label="Download PDF"
            href={samplePdf(item.id, item.version) + '?download=1'}
            target="_blank"
            rel="noreferrer"
          >
            <WorkspaceIcon name="download" className="size-4" />
            Download PDF
          </a>
        </>
      )}
      {canUse && (
        <PackageActionLink
          to={packagePath(
            item.id,
            '&view=share' + (canEdit ? '' : '&version=' + item.version),
          )}
          icon="external"
        >
          Share Package
        </PackageActionLink>
      )}
      {canUse && library.conversionEnabled && (
        <PackageActionLink to={estimatePath(item.id, item.version)} icon="plus">
          Create Client Estimate
        </PackageActionLink>
      )}
      {canManageWebsite && (
        <PackageActionLink
          to={packagePath(item.id, '&view=website')}
          icon="website"
        >
          Website Visibility
        </PackageActionLink>
      )}
    </div>
  );
}

export function PackageList({
  library,
  archived,
  owner,
  preview,
  done,
  reload,
  selected,
  toggle,
  selectAll,
  selectionReady,
}: {
  library: PackageLibrary;
  archived: boolean;
  owner: boolean;
  preview: (item: PackageActionRecord) => void;
  done: (id: string) => void;
  reload: () => void;
  selected: Set<string>;
  toggle: (id: string) => void;
  selectAll: (checked: boolean) => void;
  selectionReady: boolean;
}) {
  const matchingIds = library.matchingIds ?? [];
  const selectedMatches = matchingIds.filter((id) => selected.has(id)).length;
  const allSelected =
    matchingIds.length > 0 && selectedMatches === matchingIds.length;
  const indeterminate = selectedMatches > 0 && !allSelected;
  const categories = new Map(
    library.categories.map(({ id, name }) => [id, name]),
  );
  return (
    <table
      className={'package-table' + (owner ? ' package-table-selectable' : '')}
      role="table"
      aria-label="Photography packages"
    >
      <thead role="rowgroup">
        <tr role="row">
          <th scope="col" role="columnheader">
            {owner ? (
              <label className="package-name package-select-all">
                <input
                  type="checkbox"
                  className="package-export-select"
                  aria-label="Select all matching packages"
                  aria-checked={indeterminate ? 'mixed' : allSelected}
                  title="Select all packages matching the current search and filters"
                  checked={allSelected}
                  disabled={!selectionReady || !matchingIds.length}
                  ref={(input) => {
                    if (input) input.indeterminate = indeterminate;
                  }}
                  onChange={(event) => selectAll(event.target.checked)}
                />
                <span>Package name</span>
              </label>
            ) : (
              'Package name'
            )}
          </th>
          <th scope="col" role="columnheader" className="package-col-category">
            Category
          </th>
          <th scope="col" role="columnheader" className="package-col-price">
            Package price
          </th>
          <th
            scope="col"
            role="columnheader"
            className="package-col-visibility"
          >
            Website visibility
          </th>
          <th scope="col" role="columnheader" className="package-col-actions">
            Actions
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {library.packages.map((item) => (
          <tr key={item.id} role="row">
            <th scope="row" role="rowheader" className="package-cell-name">
              <div className="package-name">
                {owner && (
                  <input
                    type="checkbox"
                    className="package-export-select"
                    aria-label={'Select ' + item.name}
                    checked={selected.has(item.id)}
                    onChange={() => toggle(item.id)}
                  />
                )}
                <span className="package-category-icon">
                  <WorkspaceIcon name="camera" className="size-4" />
                </span>
                <Link to={packagePath(item.id)} title={item.name}>
                  {item.name}
                </Link>
              </div>
            </th>
            <td role="cell" className="package-cell-category">
              <span title={categories.get(item.categoryId)}>
                {categories.get(item.categoryId)}
              </span>
            </td>
            <td role="cell" className="package-cell-price">
              {item.totalPaise === undefined ? (
                '—'
              ) : (
                <MoneyText paise={item.totalPaise} />
              )}
            </td>
            <td role="cell" className="package-cell-visibility">
              <span
                className={
                  'package-visibility' +
                  (item.onWebsite ? ' package-visibility-public' : '')
                }
              >
                {item.onWebsite ? 'On website' : 'Not on website'}
              </span>
            </td>
            <td role="cell" className="package-cell-actions">
              <div
                className="package-row-actions"
                role="group"
                aria-label={'Actions for ' + item.name}
              >
                <PackageQuickActions
                  item={item}
                  pdf={library.pdf}
                  archived={archived}
                  preview={(selected) => preview({ ...selected, archived })}
                />
                <PackageMenu
                  item={item}
                  owner={owner}
                  archived={archived}
                  libraryActions={{
                    pdf: library.pdf,
                    conversionEnabled: library.conversionEnabled,
                  }}
                  done={done}
                  onArchived={reload}
                />
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
