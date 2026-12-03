export async function api<T = any>(
  path: string,
  options: RequestInit = { csrf: undefined } as RequestInit,
  csrf?: string,
): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...options,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(csrf ? { "x-csrf-token": csrf } : {}),
      ...options.headers,
    },
  });
  const body = await res
    .json()
    .catch(() => ({ error: "The service could not be reached" }));
  if (!res.ok)
    throw new Error(
      body.details
        ? `${body.error}: ${body.details.map((d: any) => `${d.field}: ${d.message}`).join("; ")}`
        : body.error || "Request failed",
    );
  return body;
}
