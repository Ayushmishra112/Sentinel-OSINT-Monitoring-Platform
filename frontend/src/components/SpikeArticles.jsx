import React, { useState } from 'react';
import { loadArticles } from '../lib/data/load';
import { webUrl } from '../lib/format';

// The headlines from the time and region of a spike. Only those collected at the
// time are kept, so older spikes may have none.
export default function SpikeArticles({ region, start, hours }) {
  const [articles, setArticles] = useState(null); // null: closed
  const [failed, setFailed] = useState(false);

  const toggle = () => {
    if (articles) { setArticles(null); return; }
    setFailed(false);
    loadArticles(region, start, hours).then(setArticles).catch(() => setFailed(true));
  };

  return (
    <div>
      <button type="button" onClick={toggle} aria-expanded={Boolean(articles)} className="text-[12px] text-[#9ab4ce] py-1 max-lg:min-h-[44px]">
        {articles ? 'Hide articles' : 'Show articles'}
      </button>
      {failed && <p className="text-[12px] text-[#d99b8c]">Could not load the articles.</p>}
      {articles && (
        <ul className="pb-1 space-y-1 max-w-md">
          {articles.length === 0 && <li className="text-[12px] text-[#848e9b]">No articles were kept from that time.</li>}
          {articles.map((a, i) => (
            <li key={`${i}-${a.title}`} className="text-[12px] text-[#a9b2be] leading-snug break-words">
              {webUrl(a.url) ? <a href={a.url} target="_blank" rel="noreferrer noopener" className="underline hover:text-[#eef2f7]">{a.title}</a> : a.title}
              {a.outlet && <span className="text-[#848e9b]"> · {a.outlet}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
