export class WorkspaceError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export async function workspaceRequest<T>(data?: unknown): Promise<T> {
  const response = await fetch("/api/workspace", {
    cache: "no-store", signal: AbortSignal.timeout(10_000),
    ...(data ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) } : {}),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new WorkspaceError(body?.error ?? "Could not reach the workspace.", response.status);
  }
  return response.json();
}
