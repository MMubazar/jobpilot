const USER_AGENT = "JobPilot/1.0 (personal job search tool)";

export class SourceError extends Error {
  constructor(
    readonly source: string,
    message: string,
  ) {
    super(`${source}: ${message}`);
    this.name = "SourceError";
  }
}

/** JSON GET with a hard timeout and one retry on transient (5xx / network) failures. */
export async function getJson<T>(source: string, url: string, timeoutMs = 15_000): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "user-agent": USER_AGENT, accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
      if (res.status >= 500) throw new SourceError(source, `HTTP ${res.status}`);
      if (!res.ok) throw new SourceError(source, `HTTP ${res.status} (not retried)`);
      return (await res.json()) as T;
    } catch (err) {
      lastError = err;
      if (err instanceof SourceError && err.message.includes("not retried")) break;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 800));
    }
  }
  if (lastError instanceof SourceError) throw lastError;
  throw new SourceError(source, lastError instanceof Error ? lastError.message : "request failed");
}
