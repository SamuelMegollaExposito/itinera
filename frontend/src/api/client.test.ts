import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, tokenStore } from './client';

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  tokenStore.clear();
});

describe('api client', () => {
  it('sends the bearer token, JSON body and query string', async () => {
    tokenStore.set('abc');
    const fetchMock = mockFetch(200, { ok: true });
    await api('/trips', {
      method: 'POST',
      body: { title: 'x' },
      query: { limit: 5, q: undefined },
    });

    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.pathname).toBe('/api/trips');
    expect(url.search).toBe('?limit=5');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer abc');
    expect(init.body).toBe('{"title":"x"}');
  });

  it('turns the API error envelope into an ApiError', async () => {
    mockFetch(404, { error: { code: 'NOT_FOUND', message: 'Trip not found' } });
    const error = await api('/trips/1').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, code: 'NOT_FOUND', message: 'Trip not found' });
  });

  it('returns undefined for 204 No Content', async () => {
    mockFetch(204, undefined);
    await expect(api('/trips/1', { method: 'DELETE' })).resolves.toBeUndefined();
  });

  it('reports network failures with a stable code', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(api('/feed/explore')).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
  });
});
