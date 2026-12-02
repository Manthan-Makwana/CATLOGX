import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Info, ArrowRight, RefreshCw } from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { Button, StatusBadge, EmptyState } from '../../components/ui/Primitives';

interface InsightItem {
  id: string;
  severity: 'critical' | 'warning' | 'info' | 'positive';
  category: string;
  title: string;
  description: string;
  count: number;
  actionLabel: string;
  actionRoute: string;
  affectedProducts: Array<{
    _id: string;
    name: string;
    sku: string;
    metric?: string;
    editRoute: string;
  }>;
}

export const SmartInsightsPage: React.FC = () => {
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['admin-insights'],
    queryFn: () =>
      apiRequest<{
        generatedAt: string;
        insights: InsightItem[];
        summary: { criticalCount: number; warningCount: number; totalActionable: number };
      }>('/insights'),
  });

  const payload = data?.data;
  const insights = payload?.insights ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
            Live MongoDB Diagnostics
          </p>
          <h1 className="font-display text-3xl font-bold mt-1">Smart Insights</h1>
        </div>
        <Button variant="secondary" loading={isFetching} onClick={() => void refetch()}>
          <RefreshCw className="w-4 h-4" /> Refresh Diagnostics
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-32 bg-card border border-border animate-pulse" />
          ))}
        </div>
      ) : insights.length === 0 ? (
        <EmptyState
          title="No issues detected"
          description="Your catalog meets completeness, pricing, media, and stock health thresholds."
        />
      ) : (
        <div className="space-y-5">
          {insights.map((insight) => (
            <div key={insight.id} className="border border-border bg-card p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  {insight.severity === 'critical' ? (
                    <AlertTriangle className="w-5 h-5 text-danger shrink-0 mt-1" />
                  ) : insight.severity === 'warning' ? (
                    <AlertTriangle className="w-5 h-5 text-warning shrink-0 mt-1" />
                  ) : insight.severity === 'positive' ? (
                    <CheckCircle2 className="w-5 h-5 text-success shrink-0 mt-1" />
                  ) : (
                    <Info className="w-5 h-5 text-accent shrink-0 mt-1" />
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge
                        label={insight.category}
                        tone={
                          insight.severity === 'critical'
                            ? 'danger'
                            : insight.severity === 'warning'
                              ? 'warning'
                              : insight.severity === 'positive'
                                ? 'success'
                                : 'accent'
                        }
                      />
                    </div>
                    <h2 className="font-display text-xl font-semibold mt-2">{insight.title}</h2>
                    <p className="text-sm text-muted-foreground mt-1">{insight.description}</p>
                  </div>
                </div>

                <Link to={insight.actionRoute}>
                  <Button variant="secondary" size="sm">
                    {insight.actionLabel} <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>

              {insight.affectedProducts.length > 0 && (
                <div className="border-t border-border pt-3 flex flex-wrap gap-2">
                  {insight.affectedProducts.map((item) => (
                    <Link
                      key={item._id}
                      to={item.editRoute}
                      className="border border-border px-3 py-1.5 text-xs font-mono hover:border-accent transition-colors"
                    >
                      {item.name} ({item.sku})
                      {item.metric ? ` · ${item.metric}` : ''}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
