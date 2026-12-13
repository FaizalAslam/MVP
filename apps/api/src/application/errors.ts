export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly currentVersions: Record<string, string | number | null> | undefined;
  constructor(status: number, code: string, message: string, currentVersions?: Record<string, string | number | null>) {
    super(message); this.status = status; this.code = code; this.currentVersions = currentVersions;
  }
}
