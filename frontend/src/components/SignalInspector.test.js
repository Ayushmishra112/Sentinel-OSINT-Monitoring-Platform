import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { SignalInspector } from './SignalInspector';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

test('a selected signal lists what it is connected to', () => {
  const domains = [{ id: 'cyber', label: 'Cyber', color: '#fff' }];
  const nodes = [
    { id: 'a', name: 'Alpha', domain: 'cyber', val: 5, color: '#fff', isAnchor: true },
    { id: 'b', name: 'Beta', domain: 'cyber', val: 1, color: '#fff' },
  ];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  act(() => root.render(
    <SignalInspector
      selectedNode={nodes[0]} connected={new Set(['a', 'b'])} domainMap={{ cyber: domains[0] }} domainsCount={1}
      byId={new Map(nodes.map((n) => [n.id, n]))} domains={domains} nodes={nodes} onClear={() => {}}
    />,
  ));
  expect(host.textContent).toContain('Beta');
  expect(host.textContent).not.toMatch(/sample/i); // it shows real links too: the word would read as made-up data
  act(() => root.unmount());
  host.remove();
});
