import { useEffect, useState } from 'react';
import { studioRequest } from '../../services/http/api';

type PasswordPolicy = { minCharacters: number; maxBytes: number };

export function useNewPasswordPolicy() {
  const [policy, setPolicy] = useState<PasswordPolicy>();
  useEffect(() => {
    const controller = new AbortController();
    void studioRequest<PasswordPolicy>(
      'access/password-policy',
      undefined,
      controller.signal,
    )
      .then((value) => {
        if (
          !controller.signal.aborted &&
          Number.isSafeInteger(value?.minCharacters) &&
          value.minCharacters > 0 &&
          Number.isSafeInteger(value.maxBytes) &&
          value.maxBytes >= value.minCharacters
        )
          setPolicy(value);
      })
      .catch(() => {
        // Older or temporarily unavailable APIs still validate on submission.
      });
    return () => controller.abort();
  }, []);

  const requirements = policy
    ? `Use at least ${policy.minCharacters} characters and at most ${policy.maxBytes} UTF-8 bytes.`
    : undefined;

  function validate(password: string, confirmation: FormDataEntryValue | null) {
    if (password !== confirmation) return 'The passwords do not match.';
    if (
      policy &&
      ([...password].length < policy.minCharacters ||
        new TextEncoder().encode(password).length > policy.maxBytes)
    )
      return requirements;
  }

  return { requirements, validate };
}
