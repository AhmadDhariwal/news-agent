// Packs an answer of the program at Cloudflare with gzip when the browser accepts it. The browser
// unpacks it, so it reads exactly the same JSON. Cloudflare would pack it on its way anyway, but
// a packed answer also costs the program less CPU time: in `npm run measure:cloud` the runtime
// needed about 8 ms more for every answer above 16 kB that was not packed.

// True when Accept-Encoding allows gzip, for example "gzip, br" but not "gzip;q=0".
export function acceptsGzip(header) {
  if (typeof header !== 'string') return false;
  return header.split(',').some((part) => {
    const [name, ...options] = part.trim().toLowerCase().split(';');
    if (name.trim() !== 'gzip' && name.trim() !== '*') return false;
    const quality = options
      .map((option) => option.trim())
      .find((option) => option.startsWith('q='));
    return !quality || Number(quality.slice(2)) > 0;
  });
}

export function packed(request, response) {
  if (!response.body || response.headers.has('Content-Encoding')) return response;
  if (!acceptsGzip(request.headers.get('Accept-Encoding'))) return response;
  const headers = new Headers(response.headers);
  headers.set('Content-Encoding', 'gzip');
  headers.delete('Content-Length');
  headers.append('Vary', 'Accept-Encoding');
  return new Response(response.body.pipeThrough(new CompressionStream('gzip')), {
    status: response.status,
    statusText: response.statusText,
    headers,
    // The body is already packed: Cloudflare sends it as it is.
    encodeBody: 'manual',
  });
}
