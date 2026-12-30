import { useId } from 'react';
import type { AccessScope } from '../data/accessRoles';
import './accessPermissions.css';

const labels: Record<AccessScope, [string, string]> = {
  none: ['No access', 'No access'],
  own: ['Own records', 'Own'],
  assigned: ['Assigned work', 'Assigned'],
  all: ['All records', 'All records'],
};

export default function AccessScopeSelector({
  label,
  scopes,
  value,
  onChange,
}: {
  label: string;
  scopes: readonly AccessScope[];
  value: AccessScope;
  onChange: (scope: AccessScope) => void;
}) {
  const id = useId();
  const options = [...new Set<AccessScope>(['none', ...scopes])];
  return (
    <div className="access-scope" role="radiogroup" aria-label={label}>
      {options.map((scope) => (
        <label key={scope} className="access-scope-segment" data-scope={scope}>
          <input
            type="radio"
            name={id}
            value={scope}
            checked={scope === value}
            onChange={() => onChange(scope)}
            aria-label={labels[scope][0]}
          />
          <span>
            <svg aria-hidden="true" viewBox="0 0 16 16">
              <path d="m3 8 3 3 7-7" />
            </svg>
            <span className="access-scope-full">{labels[scope][0]}</span>
            <span className="access-scope-short">{labels[scope][1]}</span>
          </span>
        </label>
      ))}
    </div>
  );
}
