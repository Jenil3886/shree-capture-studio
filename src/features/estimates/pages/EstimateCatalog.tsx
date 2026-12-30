import './structured-estimate.css';
import { galleryService, isGalleryService } from '../structuredEstimate';
import { useEffect, useState } from 'react';
import { Panel } from '../../../components/ui/ui';
import { Tabs } from '../../../components/ui/controls/Fields';
import { Choice } from '../components/StructuredFields';
import {
  structuredRequest,
  type CatalogEntry,
  type Kind,
} from '../structuredEstimate';
import { kinds, CatalogEditor } from '../components/EstimateCatalogEditor';

export function EstimateCatalog({ initial = 'service' }: { initial?: Kind }) {
  const [kind, setKind] = useState<Kind>(initial);
  const [selection, setSelection] = useState('');
  const [generation, reload] = useState(0);
  const [catalog, setCatalog] = useState<CatalogEntry[]>();
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    const abort = new AbortController();
    void structuredRequest<{ items: CatalogEntry[] }>(
      'catalog',
      undefined,
      abort.signal,
    )
      .then(({ items }) => {
        if (!abort.signal.aborted) {
          setCatalog(items);
          setError('');
        }
      })
      .catch((error: Error) => {
        if (!abort.signal.aborted) setError(error.message);
      });
    return () => abort.abort();
  }, [generation]);
  const entry = catalog?.find((item) => item.id === selection);
  return (
    <Panel title="Estimation catalogue" icon="package" tone="amber">
      <div className="stack">
        <Tabs
          values={Object.values(kinds)}
          value={kinds[kind]}
          label="Estimation catalogue type"
          onChange={(value) => {
            const key = (Object.keys(kinds) as Kind[]).find(
              (item) => kinds[item] === value,
            );
            if (key) {
              setKind(key);
              setSelection('');
              setMessage('');
            }
          }}
        />
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {catalog && (
          <>
            <Choice
              label="Catalogue record"
              value={selection}
              choices={[
                ['', 'Create a new record'],
                ...(kind === 'deliverable' &&
                !catalog.some((row) => isGalleryService(row.value.name))
                  ? [
                      [
                        'gallery-starter',
                        galleryService + ' · Coming Soon',
                      ] as const,
                    ]
                  : []),
                ...catalog
                  .filter(
                    (item) =>
                      item.value.kind === kind &&
                      !(
                        item.value.kind === 'proposal' &&
                        item.value.preset === 'Studio default'
                      ),
                  )
                  .map(
                    (item) =>
                      [
                        item.id,
                        item.value.name +
                          ' · V' +
                          item.revision +
                          (item.value.archived ? ' · Archived' : '') +
                          (item.value.availability === 'disabled'
                            ? ' · Disabled'
                            : item.value.availability === 'coming-soon' ||
                                (isGalleryService(item.value.name) &&
                                  !item.privacyApproved)
                              ? ' · Coming Soon'
                              : '') +
                          (item.capabilityApproved ? ' · Approved' : ''),
                      ] as const,
                  ),
              ]}
              change={(key) => {
                setSelection(key);
                setMessage('');
              }}
            />
            <CatalogEditor
              key={kind + ':' + selection + ':' + generation}
              galleryStarter={selection === 'gallery-starter'}
              entry={entry}
              kind={kind}
              catalog={catalog}
              onSaved={() => {
                setCatalog(undefined);
                setSelection('');
                setMessage('Catalogue revision saved.');
                reload((current) => current + 1);
              }}
            />
          </>
        )}
      </div>
    </Panel>
  );
}

export { CatalogEditor } from '../components/EstimateCatalogEditor';
