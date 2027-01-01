import { PageTitle } from '../../../components/ui/ContextIcon';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { lazy, useSyncExternalStore } from 'react';
import { version } from '../../../../package.json';
import { Avatar } from '../../../app/layouts/ProfileMenu';
import { useAccount, displayName } from '../../auth/account';
import WorkspaceIcon, {
  type WorkspaceIconName,
} from '../../../components/ui/WorkspaceIcon';
import PersonalProfile from './PersonalProfile';
import './settings.css';
import { Appearance } from '../components/AppearanceSettings';
import { Security } from '../components/SecuritySettings';
import { ApplicationPanel } from '../components/InstallSettings';

const BusinessSettings = lazy(() => import('./BusinessSettings'));

const Advanced = lazy(() => import('./SettingsTools'));

const Backups = lazy(() => import('./Backups'));

const SystemHealth = lazy(() => import('./SystemHealth'));

type Item = [string, string, WorkspaceIconName, string];

const profile: Item = [
  'profile',
  'My Profile',
  'member',
  'Manage your identity and contact details in Studio.',
];

const personal: Item[] = [
  [
    'appearance',
    'Appearance',
    'appearance',
    'Choose how Shree Capture Studio looks on your device.',
  ],
  [
    'security',
    'Security',
    'shield',
    'Review your session and manage access to your account.',
  ],
];

const business: Item[] = [
  [
    'details',
    'Business Information',
    'studio',
    'Manage your business identity and choose which details are public.',
  ],
  [
    'business',
    'Contact & Social Links',
    'studio',
    'Manage the contact information shown on the public website.',
  ],
  ['branding', 'Branding', 'studio', 'Choose approved brand assets.'],
  [
    'documents',
    'Documents',
    'receipt',
    'Set numbering and default terms for future documents.',
  ],
  [
    'quotations',
    'Quotation Settings',
    'receipt',
    'Manage reusable proposal content, services, payment templates and terms.',
  ],
  [
    'packages',
    'Service Packages',
    'package',
    'Reuse pricing and deliverables in new estimates.',
  ],
];

const system: Item[] = [
  ['system-health', 'System Health', 'session', ''],
  ['backups', 'Backup & Recovery', 'history', ''],
  [
    'team',
    'Team & Access',
    'clients',
    'Manage the people who work with your studio.',
  ],
];

const install: Item = [
  'install',
  'Application',
  'phone',
  'Manage your studio directly from your home screen.',
];

const media = matchMedia('(min-width: 768px)');

function subscribe(fn: () => void) {
  media.addEventListener('change', fn);
  return () => media.removeEventListener('change', fn);
}

const href = (id: string) =>
  id === 'profile' ? '/profile' : '/settings/' + id;

export default function ApplicationSettings() {
  const desktop = useSyncExternalStore(subscribe, () => media.matches);
  const { session } = useAccount();
  const owner = session.role === 'owner';
  const { category } = useParams();
  const { pathname, key } = useLocation();
  const id =
    pathname === '/profile'
      ? 'profile'
      : (category ?? (desktop ? 'profile' : ''));
  const groups: [string, Item[]][] = [
    ['Personal', desktop ? [profile, ...personal] : personal],
  ];
  if (owner) groups.push(['Business', business], ['System', system]);
  groups.push(['Device', [install]]);
  const active = [
    profile,
    ...personal,
    ...(owner ? [...business, ...system] : []),
    install,
  ].find((item) => item[0] === id);
  if (id && !active) return <Navigate replace to="/settings" />;
  const back = desktop ? null : (
    <Link
      className="inline-flex min-h-11 items-center gap-2 text-sm"
      to={
        active
          ? '/settings'
          : session.role === 'portfolio-editor'
            ? '/media'
            : session.role === 'editor'
              ? '/delivery'
              : session.role === 'custom'
                ? '/'
                : '/dashboard'
      }
    >
      <WorkspaceIcon name="arrow" className="size-4 rotate-180" />
      {active ? 'Settings' : 'Workspace'}
    </Link>
  );
  return (
    <div className="settings-root">
      {back}
      <header
        className={desktop ? 'settings-title page-heading' : 'settings-title'}
      >
        <PageTitle
          icon={!desktop && active ? active[2] : 'settings'}
          className="text-2xl font-semibold"
        >
          {!desktop && active ? active[1] : 'Settings'}
        </PageTitle>
        {desktop && (
          <p className="mt-1 text-sm text-muted">
            {owner
              ? 'Manage your account, studio and application preferences.'
              : 'Manage your account and application preferences.'}
          </p>
        )}
      </header>
      <div className="settings-layout">
        {(desktop || !active) && (
          <nav aria-label="Settings categories" className="settings-navigation">
            {!desktop && (
              <Link className="settings-row bg-surface" to="/profile">
                <Avatar />
                <span className="min-w-0 flex-1">
                  <strong className="block truncate">
                    {displayName(session)}
                  </strong>
                  <span className="block text-xs capitalize text-muted">
                    {session.role.replaceAll('-', ' ')}
                  </span>
                </span>
                <WorkspaceIcon name="arrow" />
              </Link>
            )}
            {groups.map(([label, items]) => (
              <div key={label}>
                <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
                  {label}
                </h2>
                <div className="settings-links">
                  {items.map(([key, text, icon]) => (
                    <Link
                      key={key}
                      className="settings-row"
                      aria-current={id === key ? 'page' : undefined}
                      to={href(key)}
                    >
                      <WorkspaceIcon name={icon} />
                      {text}
                      {!desktop && (
                        <WorkspaceIcon
                          name="arrow"
                          className="ml-auto size-4"
                        />
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
            {!desktop && (
              <p className="text-center text-xs text-muted">
                Shree Capture Studio · v{version}
              </p>
            )}
          </nav>
        )}
        {active && (
          <section key={id} aria-label={active[1]} className="settings-content">
            {(desktop || active[3]) && (
              <div className="settings-intro">
                {desktop && (
                  <h2 className="text-lg font-semibold">{active[1]}</h2>
                )}
                {active[3] && <p className="text-sm text-muted">{active[3]}</p>}
              </div>
            )}
            {id === 'profile' && <PersonalProfile key={session.email + key} />}
            {id === 'appearance' && <Appearance />}
            {id === 'security' && <Security />}
            {id === 'install' && <ApplicationPanel />}
            {owner && id === 'system-health' && <SystemHealth />}
            {owner && id === 'backups' && <Backups />}
            {owner &&
              [
                'details',
                'business',
                'branding',
                'documents',
                'packages',
              ].includes(id) && (
                <BusinessSettings title={active[1]} category={id} />
              )}
            {owner && id === 'team' && (
              <div className="grid gap-1">
                {[
                  ['Team Members', '/team-members'],
                  ['Team & Access', '/team'],
                ].map(([text, to]) => (
                  <Link
                    key={to}
                    className="settings-row hover:bg-surface-hover"
                    to={to}
                  >
                    {text}
                    <WorkspaceIcon name="arrow" className="ml-auto size-4" />
                  </Link>
                ))}
              </div>
            )}
            {owner && ['documents', 'packages', 'quotations'].includes(id) && (
              <Advanced category={id} />
            )}
          </section>
        )}
      </div>
    </div>
  );
}

export { ApplicationPanel } from '../components/InstallSettings';
