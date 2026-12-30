import { useState } from 'react';
import { version } from '../../../../package.json';
import { Dialog } from '../../../components/ui/ui';
import WorkspaceIcon from '../../../components/ui/WorkspaceIcon';
import { installationGuide, installStudio, useInstallation } from '../../../app/pwa';

const guides = {
  mac: {
    title: 'Add Studio to your Dock',
    steps: [
      <>
        In Safari, open <strong>File</strong> in the Mac menu bar.
      </>,
      <>
        Choose <strong>Add to Dock</strong>.
      </>,
      <>
        Check the name, then click <strong>Add</strong>.
      </>,
    ],
    note: 'If the option is missing, use Safari on macOS Sonoma or later.',
  },
  ios: {
    title: 'Add Studio to your Home Screen',
    steps: [
      <>
        Open this page in <strong>Safari</strong> and tap <strong>Share</strong>
        .
      </>,
      <>
        Choose <strong>Add to Home Screen</strong>.
      </>,
      <>
        Turn on <strong>Open as Web App</strong> if shown, then tap{' '}
        <strong>Add</strong>.
      </>,
    ],
    note: 'If the option is missing, check Edit Actions in the Share menu.',
  },
  chrome: browserSteps(
    'Chrome',
    <>
      Under <strong>Cast, save, and share</strong>, choose{' '}
      <strong>Install page as app</strong>.
    </>,
  ),
  edge: browserSteps(
    'Edge',
    <>
      Choose <strong>Apps</strong>, then{' '}
      <strong>Install this site as an app</strong>.
    </>,
  ),
  chromeAndroid: browserSteps(
    'Chrome',
    <>
      Tap <strong>Add to Home screen</strong>, then <strong>Install</strong> if
      offered.
    </>,
  ),
  edgeAndroid: browserSteps(
    'Edge',
    <>
      Tap <strong>Add to phone</strong> or <strong>Add to Home screen</strong>{' '}
      if offered.
    </>,
  ),
  firefoxAndroid: browserSteps(
    'Firefox',
    <>
      Tap <strong>Install</strong> if offered.
    </>,
  ),
  samsung: browserSteps(
    'Samsung Internet',
    <>
      Choose <strong>Add page to</strong>, then <strong>Home screen</strong>.
    </>,
  ),
};

function browserSteps(browser: string, action: React.ReactNode) {
  return {
    title: 'Install Studio with ' + browser,
    steps: [
      <>
        Open the <strong>{browser}</strong> menu.
      </>,
      action,
      <>Follow the instructions in {browser}.</>,
    ],
    note: 'If no install option appears, installation may be unavailable here. A shortcut alone does not install the app.',
  };
}

export function ApplicationPanel() {
  const mode = useInstallation();
  const [instructions, setInstructions] = useState(false);
  const platform = installationGuide();
  const guide = platform && guides[platform];
  const native = mode === 'available';
  return (
    <div id="application" className="stack">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <img
            src="/studio/app/any-192.png"
            width="48"
            height="48"
            alt=""
            className="size-12 shrink-0 rounded-xl"
          />
          <div>
            <h3 className="font-semibold">Shree Capture Studio</h3>
            <p className="mt-0.5 text-sm text-muted">Version {version}</p>
          </div>
        </div>
        <div role="status" className="text-sm sm:max-w-[45%]">
          {mode === 'installed' ? (
            <span className="inline-flex items-center gap-2 font-medium text-accent">
              <WorkspaceIcon name="success" className="size-5" />
              App Installed
            </span>
          ) : mode === 'prompting' ? (
            'Waiting for your choice…'
          ) : mode === 'accepted' ? (
            'Installation requested. Check your device for Studio.'
          ) : (
            <div className="flex flex-col gap-2 sm:items-end">
              {mode === 'dismissed' && (
                <p className="text-muted">Installation dismissed.</p>
              )}
              {mode === 'failed' && (
                <p className="text-muted">Could not open the installer.</p>
              )}
              {native || guide ? (
                <button
                  type="button"
                  className="btn primary w-full sm:w-auto"
                  aria-haspopup={native ? undefined : 'dialog'}
                  onClick={() =>
                    native ? void installStudio() : setInstructions(true)
                  }
                >
                  <WorkspaceIcon name="download" className="size-4" /> Install
                  App
                </button>
              ) : (
                <p className="text-muted">
                  Installation is unavailable here. Open Studio in Chrome, Edge
                  or Safari to check availability.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      {instructions && guide && mode !== 'installed' && (
        <Dialog title={guide.title} onClose={() => setInstructions(false)}>
          <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed marker:font-semibold marker:text-accent">
            {guide.steps.map((step, i) => (
              <li className="pl-1" key={i}>
                {step}
              </li>
            ))}
          </ol>
          <p className="my-4 text-sm text-muted">{guide.note}</p>
          <div className="dialog-actions">
            <button
              type="button"
              className="btn primary"
              onClick={() => setInstructions(false)}
            >
              Done
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
