import { useAccount } from '../../auth/account';
import { Radio } from '../../../components/ui/controls/Fields';
import { appearances, setAppearance } from '../../../app/providers/appearance';
import WorkspaceIcon from '../../../components/ui/WorkspaceIcon';

export function Appearance() {
  const { appearance, updateAppearance } = useAccount();
  return (
    <div className="settings-preferences grid gap-4">
      <fieldset>
        <legend className="mb-3 text-sm font-semibold">Interface theme</legend>
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {appearances.map((option) => (
            <label
              key={option}
              className="appearance-option min-w-0 cursor-pointer"
            >
              <Radio
                name="appearance"
                className="sr-only"
                value={option}
                checked={appearance === option}
                onChange={() => {
                  setAppearance(option);
                  updateAppearance(option);
                }}
              />
              <span className="theme-choice">
                <span className="theme-preview" aria-hidden="true">
                  {(option === 'system' ? ['dark', 'light'] : [option]).map(
                    (theme) => (
                      <span key={theme} className={'theme-art theme-' + theme}>
                        <i />
                        <b />
                        <b />
                        <b />
                      </span>
                    ),
                  )}
                </span>
                <span className="mt-2 flex items-center justify-center gap-1 text-xs capitalize sm:text-sm">
                  {option}
                  {option === appearance && (
                    <WorkspaceIcon
                      name="success"
                      className="size-3.5 text-accent"
                    />
                  )}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="border-t border-line pt-4 text-sm text-muted">
        Your appearance preference is saved automatically on this device.
      </p>
    </div>
  );
}
