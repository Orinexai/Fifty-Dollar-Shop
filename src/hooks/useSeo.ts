import { useEffect } from 'react';

interface SeoConfig {
  title: string;
  description: string;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

export function useSeo({ title, description, jsonLd }: SeoConfig) {
  useEffect(() => {
    const fullTitle = title.includes('Fifty Dollar Shop') ? title : `${title} — Fifty Dollar Shop`;
    document.title = fullTitle;

    const updateMeta = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el) {
        el.setAttribute('content', content);
      }
    };

    updateMeta('meta[name="description"]', description);
    updateMeta('meta[property="og:title"]', fullTitle);
    updateMeta('meta[property="og:description"]', description);

    const existingScript = document.getElementById('veron-json-ld');
    if (jsonLd) {
      const script = existingScript || document.createElement('script');
      script.id = 'veron-json-ld';
      script.setAttribute('type', 'application/ld+json');
      script.textContent = JSON.stringify(jsonLd);
      if (!existingScript) {
        document.head.appendChild(script);
      }
    } else if (existingScript) {
      existingScript.remove();
    }
  }, [title, description, jsonLd]);
}
