import React from 'react';

// The views are separate chunks. If one cannot be downloaded (network drop, or a
// new deploy while the page was open), keep the rest of the app and offer a reload.
export default class ViewBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex-1 w-full h-full flex flex-col items-center justify-center gap-3 text-[11px] text-[#8a93a0]">
        <span>This view failed to load.</span>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-2.5 py-1 border border-[rgba(221,227,234,0.10)] text-[#8a93a0] hover:text-[#b8c2cf] tracking-[0.04em]"
        >
          Reload
        </button>
      </div>
    );
  }
}
