export async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const response = await fetch(url, { ...options, credentials: 'same-origin' });
  if (response.status === 401 && url !== '/api/auth/me') {
    window.dispatchEvent(new Event('fpms:expired'));
  }
  return response;
}

export async function authFetchJson<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<{ data: T | null; error: string | null; status: number }> {
  try {
    const res = await authFetch(url, options);
    const json = await res.json().catch(() => null);

    if (!res.ok) {
      return {
        data: null,
        error: json?.error || `Request failed with status ${res.status}`,
        status: res.status,
      };
    }

    return {
      data: json as T,
      error: null,
      status: res.status,
    };
  } catch (err: any) {
    return {
      data: null,
      error: err?.message || 'Network error',
      status: 0,
    };
  }
}
