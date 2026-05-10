import { useEffect, useState } from 'react';

const cache = new Map();
const inFlight = new Map();

async function fetchPreview(url) {
  if (cache.has(url)) return cache.get(url);
  if (inFlight.has(url)) return inFlight.get(url);

  const promise = fetch(`https://api.microlink.io?url=${encodeURIComponent(url)}`)
    .then(r => r.json())
    .then(json => {
      const data = json.status === 'success' ? json.data : null;
      cache.set(url, data);
      inFlight.delete(url);
      return data;
    })
    .catch(() => {
      cache.set(url, null);
      inFlight.delete(url);
      return null;
    });

  inFlight.set(url, promise);
  return promise;
}

export function LinkPreview({ href, children }) {
  const [data, setData] = useState(() => cache.get(href));
  const [loaded, setLoaded] = useState(() => cache.has(href));

  useEffect(() => {
    if (cache.has(href)) {
      setData(cache.get(href));
      setLoaded(true);
      return;
    }
    let cancelled = false;
    fetchPreview(href).then(d => {
      if (!cancelled) {
        setData(d);
        setLoaded(true);
      }
    });
    return () => { cancelled = true; };
  }, [href]);

  let hostname = '';
  try { hostname = new URL(href).hostname.replace(/^www\./, ''); } catch (_) { hostname = href; }

  // While loading or if preview failed, fall back to plain link
  if (!loaded || !data || (!data.title && !data.image?.url)) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        style={{ color: 'var(--primary)', textDecoration: 'underline' }}
      >
        {children}
      </a>
    );
  }

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="gc-link-preview">
      {data.image?.url && (
        <span className="gc-lp-img-wrap">
          <img src={data.image.url} alt="" className="gc-lp-img" loading="lazy" />
        </span>
      )}
      <span className="gc-lp-content">
        <span className="gc-lp-host">{hostname}</span>
        {data.title && <span className="gc-lp-title">{data.title}</span>}
        {data.description && <span className="gc-lp-desc">{data.description}</span>}
      </span>
    </a>
  );
}

export default LinkPreview;
