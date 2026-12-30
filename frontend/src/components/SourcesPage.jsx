import React from 'react';
import DataGate from './DataGate';
import SourcesView from './SourcesView';
import catalogue from '../data/sourceCatalogue.json';
import { API_URL } from '../lib/data/load';
import { useResource } from '../lib/data/useResource';

function FromServer() {
  const state = useResource('status');
  return <DataGate state={state}>{(data) => <SourcesView sources={data.sources} mode={data.mode} />}</DataGate>;
}

export default function SourcesPage() {
  if (API_URL) return <FromServer />;
  return <SourcesView sources={catalogue.map((s) => ({ ...s, state: 'sample' }))} mode="sample" />;
}
