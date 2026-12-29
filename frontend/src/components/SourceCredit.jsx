import React from 'react';
import { useDashboard } from '../lib/data/dashboard';

// GDELT asks to be cited, with a link, wherever its figures are shown.
export default function SourceCredit({ className = '' }) {
  const { mode } = useDashboard();
  if (mode !== 'live') return null;
  return (
    <p data-testid="source-credit" className={`text-[11.5px] text-[#848e9b] ${className}`}>
      News data:{' '}
      <a href="https://www.gdeltproject.org/" target="_blank" rel="noreferrer noopener" className="underline hover:text-[#eef2f7]">The GDELT Project</a>
    </p>
  );
}
