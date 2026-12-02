import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Play, ExternalLink, Download, Database, Terminal } from 'lucide-react';
import { apiRequest, API_BASE_URL } from '../../services/apiClient';
import { useToast } from '../../components/ui/ToastProvider';
import { Button, FormField, inputBaseClass, StatusBadge } from '../../components/ui/Primitives';

const APPROVED_ENDPOINTS = [
  { label: 'GET /public/products?page=1&limit=4', method: 'GET' as const, path: '/public/products?page=1&limit=4' },
  { label: 'GET /public/categories', method: 'GET' as const, path: '/public/categories' },
  { label: 'GET /products?page=1&limit=5', method: 'GET' as const, path: '/products?page=1&limit=5' },
  { label: 'GET /analytics/overview', method: 'GET' as const, path: '/analytics/overview' },
  { label: 'GET /analytics/categories', method: 'GET' as const, path: '/analytics/categories' },
  { label: 'GET /insights', method: 'GET' as const, path: '/insights' },
  { label: 'GET /health', method: 'GET' as const, path: '/health' },
];

export const DeveloperCentrePage: React.FC = () => {
  const { showToast } = useToast();
  const [selectedTemplate, setSelectedTemplate] = useState('product_discovery_facet');
  const [aggSearch, setAggSearch] = useState('');
  const [includeExplain, setIncludeExplain] = useState(true);
  const [aggResult, setAggResult] = useState<{
    executionTimeMs: number;
    pipeline: unknown[];
    result: unknown;
    explain?: {
      executionTimeMillis?: number;
      totalDocsExamined?: number | null;
      totalKeysExamined?: number | null;
      nReturned?: number | null;
      winningPlanStage?: string;
    };
  } | null>(null);
  const [runningAgg, setRunningAgg] = useState(false);

  const [selectedEndpoint, setSelectedEndpoint] = useState(APPROVED_ENDPOINTS[0].path);
  const [apiOutput, setApiOutput] = useState<{
    durationMs: number;
    status: number;
    payload: unknown;
  } | null>(null);
  const [runningApi, setRunningApi] = useState(false);

  const { data: templatesRes } = useQuery({
    queryKey: ['dev-agg-templates'],
    queryFn: () =>
      apiRequest<
        Array<{ id: string; name: string; description: string; collection: string }>
      >('/developer/aggregations'),
  });

  const templates = templatesRes?.data ?? [];

  const runAggregation = async () => {
    setRunningAgg(true);
    try {
      const res = await apiRequest<{
        executionTimeMs: number;
        pipeline: unknown[];
        result: unknown;
        explain?: Record<string, any>;
      }>('/developer/aggregations/run', {
        method: 'POST',
        body: {
          templateId: selectedTemplate,
          explain: includeExplain,
          params: { search: aggSearch || undefined, page: 1, limit: 5 },
        },
      });
      setAggResult(res.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Aggregation failed', 'error');
    } finally {
      setRunningAgg(false);
    }
  };

  const runApiTest = async () => {
    setRunningApi(true);
    const start = performance.now();
    try {
      const res = await apiRequest(selectedEndpoint);
      const durationMs = Math.round((performance.now() - start) * 100) / 100;
      setApiOutput({ durationMs, status: 200, payload: res });
    } catch (err: any) {
      const durationMs = Math.round((performance.now() - start) * 100) / 100;
      setApiOutput({
        durationMs,
        status: err?.status ?? 500,
        payload: { error: err?.message || 'Request failed' },
      });
    } finally {
      setRunningApi(false);
    }
  };

  const downloadPostmanTemplate = (kind: 'collection' | 'environment') => {
    const fileContent =
      kind === 'environment'
        ? {
            name: 'CatalogX Local Environment',
            values: [
              { key: 'baseUrl', value: API_BASE_URL, enabled: true },
              { key: 'accessToken', value: '', enabled: true },
              { key: 'adminEmail', value: '', enabled: true },
              { key: 'adminPassword', value: '', enabled: true },
              { key: 'testProductId', value: '', enabled: true },
              { key: 'testCategoryId', value: '', enabled: true },
            ],
          }
        : {
            info: {
              name: 'CatalogX API Quick Collection',
              schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
            },
            item: APPROVED_ENDPOINTS.map((ep) => ({
              name: ep.label,
              request: {
                method: ep.method,
                header: [{ key: 'Authorization', value: 'Bearer {{accessToken}}' }],
                url: `{{baseUrl}}${ep.path}`,
              },
            })),
          };

    const blob = new Blob([JSON.stringify(fileContent, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      kind === 'environment'
        ? 'CatalogX.postman_environment.json'
        : 'CatalogX.postman_collection.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
            Admin-Only Diagnostics & OpenAPI
          </p>
          <h1 className="font-display text-3xl font-bold mt-1">Developer Centre</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`${API_BASE_URL}/docs`} target="_blank" rel="noopener noreferrer">
            <Button variant="secondary">
              Swagger UI <ExternalLink className="w-4 h-4" />
            </Button>
          </a>
          <Button variant="secondary" onClick={() => downloadPostmanTemplate('collection')}>
            <Download className="w-4 h-4" /> Postman Collection
          </Button>
          <Button variant="secondary" onClick={() => downloadPostmanTemplate('environment')}>
            <Download className="w-4 h-4" /> Postman Env
          </Button>
        </div>
      </div>

      {/* MongoDB Aggregation Explorer */}
      <div className="border border-border bg-card p-6 space-y-5">
        <div className="flex items-center gap-2 text-accent">
          <Database className="w-5 h-5" strokeWidth={1.5} />
          <h2 className="font-display text-xl font-bold text-foreground">
            MongoDB Aggregation Explorer
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-6">
            <FormField label="Approved Pipeline Template">
              <select
                className={inputBaseClass}
                value={selectedTemplate}
                onChange={(e) => setSelectedTemplate(e.target.value)}
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.collection})
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          <div className="md:col-span-4">
            <FormField label="Optional Search Parameter (Discovery)">
              <input
                className={inputBaseClass}
                value={aggSearch}
                onChange={(e) => setAggSearch(e.target.value)}
                placeholder="e.g. lamp or lighting"
              />
            </FormField>
          </div>
          <div className="md:col-span-2">
            <Button
              variant="filled"
              className="w-full min-h-[48px]"
              loading={runningAgg}
              onClick={() => void runAggregation()}
            >
              <Play className="w-4 h-4" /> Execute
            </Button>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-mono text-muted-foreground">
          <input
            type="checkbox"
            checked={includeExplain}
            onChange={(e) => setIncludeExplain(e.target.checked)}
            className="accent-[#FF3D00]"
          />
          Include MongoDB `explain(&apos;executionStats&apos;)` query plan metrics
        </label>

        {aggResult?.explain && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border border-border bg-background p-4 font-mono text-xs">
            <div>
              <span className="text-muted-foreground block">ENGINE TIME</span>
              <span className="text-sm font-bold text-accent">
                {aggResult.explain.executionTimeMillis ?? aggResult.executionTimeMs} ms
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">DOCS EXAMINED</span>
              <span className="text-sm font-bold">
                {aggResult.explain.totalDocsExamined ?? 'N/A'}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">KEYS EXAMINED</span>
              <span className="text-sm font-bold">
                {aggResult.explain.totalKeysExamined ?? 'N/A'}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground block">PLAN STAGE</span>
              <span className="text-sm font-bold truncate block">
                {aggResult.explain.winningPlanStage ?? 'PIPELINE'}
              </span>
            </div>
          </div>
        )}

        {aggResult && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
            <div className="border border-border bg-background p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-muted-foreground">PIPELINE STAGES</span>
                <StatusBadge label={`${aggResult.executionTimeMs} ms`} tone="accent" />
              </div>
              <pre className="text-[11px] font-mono text-muted-foreground overflow-x-auto max-h-80">
                {JSON.stringify(aggResult.pipeline, null, 2)}
              </pre>
            </div>
            <div className="border border-border bg-background p-4 space-y-2">
              <span className="text-xs font-mono text-muted-foreground block">
                LIVE MONGODB RESULT
              </span>
              <pre className="text-[11px] font-mono text-foreground overflow-x-auto max-h-80">
                {JSON.stringify(aggResult.result, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </div>

      {/* Authorized API Tester */}
      <div className="border border-border bg-card p-6 space-y-5">
        <div className="flex items-center gap-2 text-accent">
          <Terminal className="w-5 h-5" strokeWidth={1.5} />
          <h2 className="font-display text-xl font-bold text-foreground">
            Authorized API Playground
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <select
            aria-label="Select approved API endpoint"
            className={`${inputBaseClass} flex-1 font-mono text-sm`}
            value={selectedEndpoint}
            onChange={(e) => setSelectedEndpoint(e.target.value)}
          >
            {APPROVED_ENDPOINTS.map((ep) => (
              <option key={ep.path} value={ep.path}>
                {ep.label}
              </option>
            ))}
          </select>
          <Button variant="filled" loading={runningApi} onClick={() => void runApiTest()}>
            <Play className="w-4 h-4" /> Send Request
          </Button>
        </div>

        {apiOutput && (
          <div className="border border-border bg-background p-4 space-y-2">
            <div className="flex items-center gap-3 text-xs font-mono">
              <StatusBadge
                label={`HTTP ${apiOutput.status}`}
                tone={apiOutput.status < 400 ? 'success' : 'danger'}
              />
              <span className="text-muted-foreground">{apiOutput.durationMs} ms</span>
            </div>
            <pre className="text-[11px] font-mono text-foreground overflow-x-auto max-h-80">
              {JSON.stringify(apiOutput.payload, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
