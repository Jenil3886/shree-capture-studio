import { useEffect, useState } from 'react';
import { apiUrl, postJson, requestJson } from '../../services/http/request';
export const base = '/workspace/editorial-media';
export const imageUrl = (path: string) => apiUrl(path);
export const mediaCommand = <T = unknown>(path: string, value: object) =>
  requestJson<T>(base + path, postJson(value), {
    checkSession: true,
    includeErrorDetails: true,
  });
export function useMedia<T>(path: string) {
  const [attempt, setAttempt] = useState(0);
  const key = path + '#' + attempt;
  const [state, set] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    void requestJson<T>(
      base + path,
      { signal: controller.signal },
      { checkSession: true },
    ).then(
      (data) => {
        if (!controller.signal.aborted) set({ key, data });
      },
      (error: unknown) => {
        if (!controller.signal.aborted)
          set({
            key,
            error:
              error instanceof Error ? error.message : 'Could not load media.',
          });
      },
    );
    return () => controller.abort();
  }, [key, path]);
  return {
    data: state?.key === key ? state.data : undefined,
    error: state?.key === key ? state.error : undefined,
    loading: Boolean(path && state?.key !== key),
    retry: () => setAttempt((value) => value + 1),
  };
}
export type Composition = {
  x: number;
  y: number;
  width: number;
  height: number;
  focusX: number;
  focusY: number;
  rotation: 0 | 90 | 180 | 270;
  slot: string;
};
export type Version = {
  id: string;
  width: number;
  height: number;
  createdAt: string;
  label: 'upload' | 'crop';
  composition: Composition;
  published: boolean;
  originalBytes: number;
  preview: string;
  thumbnail: string;
  variants: {
    format: 'webp' | 'avif';
    width: number;
    height: number;
    bytes: number;
  }[];
};
export type Sample = {
  id: string;
  title: string;
  alt: string;
  caption: string;
  decorative: boolean;
  credit?: string;
  filename?: string;
  revision: number;
  status: 'active' | 'archived' | 'withdrawn';
  collections: string[];
  createdAt: string;
  version?: Version;
};
export type Album = {
  _id: string;
  revision: number;
  title: string;
  description: string;
  cover: string | null;
  order: number;
  archived: boolean;
};
export type Selection = Pick<
  Sample,
  'id' | 'title' | 'alt' | 'caption' | 'decorative' | 'version'
>;
export type Detail = {
  photo: Omit<Sample, 'id' | 'version'> & { _id: string; current: string };
  versions: Version[];
  usage: {
    revisionCount: number;
    releaseCount: number;
    activeRelease: string | null;
    latestDrafts: { contentId: string; revision: number }[];
    latestReleases: {
      contentId: string;
      releaseId: string;
      path: string | null;
    }[];
  };
};
export function formatBytes(bytes: number) {
  return bytes >= 1024 * 1024
    ? (bytes / (1024 * 1024)).toFixed(1) + ' MiB'
    : Math.round(bytes / 1024) + ' KiB';
}
