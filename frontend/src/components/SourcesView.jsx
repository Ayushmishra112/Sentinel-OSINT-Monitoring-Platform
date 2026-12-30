import React from 'react';
import { webUrl } from '../lib/format';

const STATES = {
  ok: ['Working', 'text-[#9fc3b0]'],
  failed: ['Failing', 'text-[#d99b8c]'],
  stale: ['Out of date', 'text-[#d99b8c]'],
  waiting: ['Not run yet', 'text-[#848e9b]'],
  not_configured: ['Not set up', 'text-[#848e9b]'],
  sample: ['Not connected', 'text-[#848e9b]'],
};

const METHOD = [
  ['Regions', 'Five fixed areas. News is matched by place names; events by their position on the map; organisations and topics by the places an article mentions.'],
  ['Attention score', 'Where the last 24 hours of news volume ranks against the previous 90 days of the same region, from 0 to 100. It measures volume of coverage, not danger.'],
  ['Change over 24 hours', 'Articles in the last 24 hours against the 24 hours before.'],
  ['Spikes', 'An hour or day far above its usual level: the median of the same time over the previous 30 days, plus at least three times the usual swing. Copies of a story count once. The articles behind a spike come with the number of outlets that reported.'],
  ['Corroboration', 'The share of independent kinds of source (news, heat, flights, internet) that also rose. A dash means fewer than two kinds are being collected, so nothing can confirm it.'],
  ['Attention level', 'Guarded from a score of 60, Elevated from 80, Critical from 95 when at least half of the sources agree.'],
  ['Signal network', 'Two things are linked when at least two articles in the past week mention both. A link says nothing about why.'],
  ['AI summaries', 'Written only from the listed items, with a citation for every statement. Statements without one are dropped. They can still be wrong: open the items. ACLED events are counted only: they are not listed or sent to the model.'],
  ['Limits', 'Only English-language news is read, and coverage is uneven: some places are reported far more than others. Satellite heat detections are not proof of military activity. Nothing here predicts events.'],
];

export default function SourcesView({ sources, mode }) {
  return (
    <div className="w-full h-full overflow-y-auto px-4 py-6 lg:px-10 lg:py-8" data-testid="sources-view">
      <div className="max-w-3xl mx-auto">
        <h2 className="text-[20px] text-[#eef2f7] font-light tracking-tight">Sources and method</h2>
        {mode === 'sample' && (
          <p className="mt-2 text-[13px] text-[#d99b8c]">
            The figures on screen are made-up sample data. These are the sources used when live collection is switched on.
          </p>
        )}

        <ul className="mt-5 border-t border-[rgba(221,227,234,0.08)]">
          {sources.map((s) => {
            const [words, tone] = STATES[s.state] || STATES.sample;
            return (
              <li key={s.id} className="py-3 border-b border-[rgba(221,227,234,0.08)]">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-[13.5px] text-[#dde3ea]">{s.label}</span>
                  <span className={`text-[11.5px] shrink-0 ${tone}`}>{words}</span>
                </div>
                <div className="mt-1 text-[12px] text-[#848e9b] leading-relaxed">
                  Credit:{' '}
                  {webUrl(s.url) ? <a href={s.url} target="_blank" rel="noreferrer noopener" className="text-[#9ab4ce] underline">{s.credit}</a> : s.credit}
                  . {s.licence}.
                  {s.needs.length > 0 && <span className="[overflow-wrap:anywhere]"> Needs {s.needs.join(', ')}.</span>}
                  {s.lastSuccess && <span> Last update {new Date(s.lastSuccess).toISOString().slice(0, 16).replace('T', ' ')} UTC.</span>}
                </div>
              </li>
            );
          })}
        </ul>

        <h3 className="mt-8 mb-2 text-[15px] text-[#dde3ea]">How the figures are worked out</h3>
        <dl>
          {METHOD.map(([term, text]) => (
            <div key={term} className="py-2 grid gap-1 sm:grid-cols-[180px_1fr]">
              <dt className="text-[12.5px] text-[#dde3ea]">{term}</dt>
              <dd className="text-[12.5px] text-[#a9b2be] leading-relaxed">{text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
