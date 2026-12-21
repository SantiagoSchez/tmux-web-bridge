/**
 * A REST call to the hub: GET without a body, POST (JSON) with one, or the method given
 * (PATCH, DELETE). A failed call throws an Error with the hub's Spanish `error` as its
 * message, the whole answer as `data` (Ajustes › Máquinas reads the kit report of a
 * failed removal there) and the HTTP status as `status` (404: the hub says it is gone).
 * `signal` drops the request (the search closed).
 */
export async function api<T>(path: string, body?: unknown, method?: 'PATCH' | 'DELETE', signal?: AbortSignal): Promise<T> {
  const init: RequestInit =
    body === undefined ? { method, signal } : { method: method ?? 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal };
  const res = await fetch(path, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? `Error ${res.status}`), { data, status: res.status });
  return data as T;
}
