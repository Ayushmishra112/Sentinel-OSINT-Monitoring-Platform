import React, { useState } from 'react';
import { useDashboard } from '../../lib/data/dashboard';
import { loadLinkArticles } from '../../lib/data/load';
import { webUrl } from '../../lib/format';

const site = (url) => url.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0];

// The articles that mention both ends of a link. Only real data has any.
export default function LinkArticles({ a, b }) {
  const dashboard = useDashboard();
  const [articles, setArticles] = useState(null); // null: closed
  const [failed, setFailed] = useState(false);
  if (dashboard?.mode !== 'live') return null;

  const toggle = () => {
    if (articles) { setArticles(null); return; }
    setFailed(false);
    loadLinkArticles(a, b).then(setArticles).catch(() => setFailed(true));
  };

  return (
    <div className="pl-3.5">
      <button type="button" onClick={toggle} aria-expanded={Boolean(articles)} className="text-[11.5px] text-[#9ab4ce] py-1 max-lg:min-h-[44px]">
        {articles ? 'Hide articles' : 'Why linked?'}
      </button>
      {failed && <p className="text-[11.5px] text-[#d99b8c]">Could not load the articles.</p>}
      {articles && (
        <ul className="pb-1 space-y-1">
          {articles.length === 0 && <li className="text-[11.5px] text-[#848e9b]">No articles kept for this link.</li>}
          {articles.filter(webUrl).map((url) => (
            <li key={url} className="text-[11.5px] truncate">
              <a href={url} target="_blank" rel="noreferrer noopener" className="text-[#a9b2be] underline hover:text-[#eef2f7]">{site(url)}</a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
