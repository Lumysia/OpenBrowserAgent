export const DOWNLOAD_ACTION = {
  download: "download",
  save: "save",
  images: "images",
  list: "list",
  wait: "wait",
  cancel: "cancel",
  retry: "retry",
} as const;

export type DownloadAction =
  (typeof DOWNLOAD_ACTION)[keyof typeof DOWNLOAD_ACTION];

export const DOWNLOAD_STATUS = {
  completed: "completed",
  failed: "failed",
  canceled: "canceled",
  inProgress: "in_progress",
  paused: "paused",
  needsConfirmation: "needs_confirmation",
  choosingLocation: "choosing_location",
} as const;

export type DownloadStatus =
  (typeof DOWNLOAD_STATUS)[keyof typeof DOWNLOAD_STATUS];

export type DownloadRecord = {
  id: number;
  status: DownloadStatus;
  name: string;
  path?: string;
  url?: string;
  finalUrl?: string;
  referrer?: string;
  mime?: string;
  bytes?: number;
  totalBytes?: number;
  startTime?: string;
  endTime?: string;
  error?: string;
  danger?: string;
  exists?: boolean;
  mine?: boolean;
  warning?: string;
};

export function isFinishedDownload(status: DownloadStatus) {
  return (
    status === DOWNLOAD_STATUS.completed ||
    status === DOWNLOAD_STATUS.failed ||
    status === DOWNLOAD_STATUS.canceled
  );
}

export function needsUserForDownload(status: DownloadStatus) {
  return (
    status === DOWNLOAD_STATUS.needsConfirmation ||
    status === DOWNLOAD_STATUS.choosingLocation
  );
}

export function downloadRecords(output: unknown): DownloadRecord[] {
  const value = (output as { downloads?: unknown } | undefined)?.downloads;
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is DownloadRecord =>
      !!item &&
      typeof item === "object" &&
      typeof (item as DownloadRecord).id === "number" &&
      typeof (item as DownloadRecord).status === "string",
  );
}
