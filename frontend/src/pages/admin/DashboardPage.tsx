import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from 'recharts';
import {
  Package,
  AlertTriangle,
  TrendingUp,
  Activity,
  Users,
  Plus,
  ArrowUpRight,
} from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { formatCurrency, formatDate } from '../../utils/format';
import { Button, StatusBadge } from '../../components/ui/Primitives';

interface OverviewResponse {
  totalProducts: number;
  publishedProducts: number;
  draftProducts: number;
  archivedProducts: number;
  categoryCount: number;
  totalUnits: number;
  inventoryCostValue: number;
  potentialRetailValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  averageHealthScore: number;
  totalViews: number;
  totalEnquiries: number;
  topProducts: Array<{
    _id: string;
    name: string;
    sku: string;
    viewCount: number;
    enquiryCount: number;
    healthScore: number;
  }>;
  customerSummary?: {
    totalRegistered: number;
    activeAccounts: number;
    loggedInLast7Days: number;
    loggedInLast30Days: number;
    newLast30Days: number;
    totalWishlistedItems: number;
    totalComparedItems: number;
  };
}

export const DashboardPage: React.FC = () => {
  const { data: overviewRes, isLoading } = useQuery({
    queryKey: ['analytics-overview'],
    queryFn: () => apiRequest<OverviewResponse>('/analytics/overview'),
  });

  const { data: catAnalyticsRes } = useQuery({
    queryKey: ['analytics-categories'],
    queryFn: () =>
      apiRequest<Array<{ categoryName: string; productCount: number; potentialRetailValue: number }>>(
        '/analytics/categories'
      ),
  });

  const { data: trendsRes } = useQuery({
    queryKey: ['analytics-trends'],
    queryFn: () =>
      apiRequest<{
        creationTrends: Array<{ month: string; createdCount: number; publishedCount: number }>;
      }>('/analytics/product-trends'),
  });

  const { data: auditRes } = useQuery({
    queryKey: ['recent-audit-logs'],
    queryFn: () =>
      apiRequest<
        Array<{
          _id: string;
          action: string;
          summary: string;
          actorEmail: string;
          createdAt: string;
        }>
      >('/audit-logs?limit=6'),
  });

  const overview = overviewRes?.data;
  const catData = catAnalyticsRes?.data ?? [];
  const trendsData = trendsRes?.data?.creationTrends ?? [];
  const recentLogs = auditRes?.data ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
            Operational Control Centre
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] mt-1">
            Studio Dashboard
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/insights">
            <Button variant="secondary">Smart Insights</Button>
          </Link>
          <Link to="/admin/products/new">
            <Button variant="filled">
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              Add Product
            </Button>
          </Link>
        </div>
      </div>

      {/* Primary KPI Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className={`h-32 bg-card border border-border animate-pulse ${
                n <= 3 ? 'lg:col-span-2' : 'lg:col-span-3'
              }`}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <div className="lg:col-span-2 min-w-0 overflow-hidden border border-border bg-card p-5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2 text-xs font-mono uppercase text-muted-foreground">
              <span>Catalog Size</span>
              <Package className="w-4 h-4 text-accent shrink-0" strokeWidth={1.5} />
            </div>
            <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums tracking-tight break-words">
              {overview?.totalProducts ?? 0}
            </p>
            <p className="text-xs font-mono text-muted-foreground leading-relaxed">
              {overview?.publishedProducts ?? 0} Published · {overview?.draftProducts ?? 0} Draft ·{' '}
              {overview?.archivedProducts ?? 0} Archived
            </p>
          </div>

          <div className="lg:col-span-2 min-w-0 overflow-hidden border border-border bg-card p-5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2 text-xs font-mono uppercase text-muted-foreground">
              <span>Inventory Valuation</span>
              <TrendingUp className="w-4 h-4 text-accent shrink-0" strokeWidth={1.5} />
            </div>
            <p className="font-mono text-xl sm:text-2xl xl:text-[26px] font-bold tabular-nums tracking-tight break-all leading-tight">
              {formatCurrency(overview?.potentialRetailValue ?? 0)}
            </p>
            <p className="text-xs font-mono text-muted-foreground leading-relaxed">
              Potential Retail Value · Cost {formatCurrency(overview?.inventoryCostValue ?? 0)}
            </p>
          </div>

          <div className="lg:col-span-2 min-w-0 overflow-hidden border border-border bg-card p-5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2 text-xs font-mono uppercase text-muted-foreground">
              <span>Stock Alerts</span>
              <AlertTriangle className="w-4 h-4 text-warning shrink-0" strokeWidth={1.5} />
            </div>
            <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums tracking-tight break-words">
              {(overview?.lowStockCount ?? 0) + (overview?.outOfStockCount ?? 0)}
            </p>
            <p className="text-xs font-mono text-muted-foreground leading-relaxed">
              {overview?.lowStockCount ?? 0} Low Stock · {overview?.outOfStockCount ?? 0} Out of Stock ·{' '}
              {overview?.totalUnits ?? 0} Units
            </p>
          </div>

          <div className="lg:col-span-3 min-w-0 overflow-hidden border border-border bg-card p-5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2 text-xs font-mono uppercase text-muted-foreground">
              <span>Quality & Engagement</span>
              <Activity className="w-4 h-4 text-success shrink-0" strokeWidth={1.5} />
            </div>
            <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums tracking-tight">
              {overview?.averageHealthScore ?? 0}
              <span className="text-sm text-muted-foreground font-normal">/100</span>
            </p>
            <p className="text-xs font-mono text-muted-foreground leading-relaxed">
              {overview?.totalViews ?? 0} Views · {overview?.totalEnquiries ?? 0} Enquiries ·{' '}
              {overview?.categoryCount ?? 0} Categories
            </p>
          </div>

          <Link
            to="/admin/analytics"
            className="lg:col-span-3 min-w-0 overflow-hidden border border-border bg-card p-5 flex flex-col justify-between gap-2 hover:border-foreground transition-colors"
          >
            <div className="flex items-center justify-between gap-2 text-xs font-mono uppercase text-muted-foreground">
              <span>Member Accounts</span>
              <Users className="w-4 h-4 text-accent shrink-0" strokeWidth={1.5} />
            </div>
            <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums tracking-tight">
              {overview?.customerSummary?.totalRegistered ?? 0}
            </p>
            <p className="text-xs font-mono text-muted-foreground leading-relaxed">
              {overview?.customerSummary?.loggedInLast7Days ?? 0} Active (7d) ·{' '}
              {overview?.customerSummary?.newLast30Days ?? 0} New (30d)
            </p>
          </Link>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Category Distribution</h2>
            <span className="text-xs font-mono text-muted-foreground">MongoDB $group</span>
          </div>
          <div className="h-64 w-full">
            {catData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs font-mono text-muted-foreground">
                No category metrics yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={catData}>
                  <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
                  <XAxis dataKey="categoryName" stroke="var(--color-muted-foreground)" fontSize={11} />
                  <YAxis stroke="var(--color-muted-foreground)" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--color-card)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 0,
                      color: 'var(--color-foreground)',
                    }}
                  />
                  <Bar dataKey="productCount" name="Products" fill="var(--color-accent)" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Monthly Creation Velocity</h2>
            <span className="text-xs font-mono text-muted-foreground">$dateToString</span>
          </div>
          <div className="h-64 w-full">
            {trendsData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs font-mono text-muted-foreground">
                No trend data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendsData}>
                  <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
                  <XAxis dataKey="month" stroke="var(--color-muted-foreground)" fontSize={11} />
                  <YAxis stroke="var(--color-muted-foreground)" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--color-card)',
                      border: '1px solid var(--color-border)',
                      borderRadius: 0,
                      color: 'var(--color-foreground)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="createdCount"
                    name="Created"
                    stroke="var(--color-accent)"
                    fill="var(--color-accent)"
                    fillOpacity={0.2}
                  />
                  <Area
                    type="monotone"
                    dataKey="publishedCount"
                    name="Published"
                    stroke="var(--color-foreground)"
                    fill="var(--color-foreground)"
                    fillOpacity={0.1}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Grid: Top Engaged + Recent Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Most Engaged Products</h2>
            <Link to="/admin/analytics" className="text-xs font-mono text-accent hover:underline">
              Full Analytics →
            </Link>
          </div>
          <div className="divide-y divide-border">
            {(overview?.topProducts ?? []).length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">No product engagement recorded yet.</p>
            ) : (
              overview?.topProducts.map((p) => (
                <div key={p._id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to={`/admin/products/${p._id}`}
                      className="text-sm font-medium hover:text-accent truncate block"
                    >
                      {p.name}
                    </Link>
                    <span className="text-xs font-mono text-muted-foreground">{p.sku}</span>
                  </div>
                  <div className="text-right font-mono text-xs shrink-0">
                    <p>{p.viewCount} views</p>
                    <p className="text-muted-foreground">{p.enquiryCount} enquiries</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Recent Studio Activity</h2>
            <Link to="/admin/activity" className="text-xs font-mono text-accent hover:underline inline-flex items-center gap-1">
              View Logs <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </Link>
          </div>
          <div className="divide-y divide-border">
            {recentLogs.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">No activity logs recorded yet.</p>
            ) : (
              recentLogs.map((log) => (
                <div key={log._id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge label={log.action} />
                    <span className="text-[11px] font-mono text-muted-foreground">
                      {formatDate(log.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-foreground">{log.summary}</p>
                  <p className="text-[11px] font-mono text-muted-foreground">{log.actorEmail}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
