import React from 'react';
import { webUrl } from '../lib/format';

// The numbers after a statement, matching the list of items below it.
export const Cites = ({ numbers = [] }) =>
  numbers.length ? <span className="text-[10px] text-[#9ab4ce] tabular-nums whitespace-nowrap"> [{numbers.join(', ')}]</span> : null;

export function EvidenceList({ items }) {
  return (
    <ol className="space-y-1.5" data-testid="evidence">
      {items.map((item) => (
        <li key={item.n} className="flex gap-2 text-[12px] text-[#a9b2be] leading-snug">
          <span className="text-[#848e9b] tabular-nums shrink-0">{item.n}.</span>
          <span className="min-w-0 break-words">
            {webUrl(item.url) ? (
              <a href={item.url} target="_blank" rel="noreferrer noopener" className="underline decoration-[rgba(154,180,206,0.4)] underline-offset-2 hover:text-[#eef2f7]">{item.title}</a>
            ) : item.title}
            <span className="text-[#848e9b]"> · {item.source}, {item.at}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
