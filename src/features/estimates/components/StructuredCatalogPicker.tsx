import { availableService } from '../structuredEstimate';
import { Combobox, Option } from '../../../components/ui/controls';
import { useMemo } from 'react';
import { Field } from '../../../components/ui/ui';
import { type CatalogEntry, type Kind } from '../structuredEstimate';

export function CatalogPicker({
  label,
  catalog,
  kind,
  choose,
}: {
  label: string;
  catalog: CatalogEntry[];
  kind: Kind;
  choose: (item: CatalogEntry) => void;
}) {
  const options = useMemo(
    () =>
      catalog.filter(
        (item) => item.value.kind === kind && availableService(item),
      ),
    [catalog, kind],
  );
  if (!options.length) return null;
  return (
    <Field label={label}>
      <Combobox
        value=""
        onValueChange={(id) => {
          const entry = options.find((x) => x.id === id);
          if (entry) choose(entry);
        }}
      >
        <Option value="">Choose…</Option>
        {options.map((e) => (
          <Option key={e.id} value={e.id}>
            {e.value.name}
            {e.capabilityApproved ? ' · Approved' : ''}
          </Option>
        ))}
      </Combobox>
    </Field>
  );
}
