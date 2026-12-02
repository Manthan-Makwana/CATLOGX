import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
} from 'recharts';
import { apiRequest } from '../../services/apiClient';
import { formatCurrency, formatDate } from '../../utils/format';
import { PaginationControls, StatusBadge } from '../../components/ui/Primitives';
import type { PaginationMeta } from '../../types/catalog';

export const AnalyticsPage: React.FC = () => {
  const [customerPage, setCustomerPage] = useState(1);
  const { data: catRes } = useQuery({
    queryKey: ['analytics-categories'],
    queryFn: () => apiRequest<any[]>('/analytics/categories'),
  });

  const { data: invRes } = useQuery({
    queryKey: ['analytics-inventory'],
    queryFn: () => apiRequest<{ distribution: any[]; lowStockItems: any[] }>('/analytics/inventory'),
  });

  const { data: priceRes } = useQuery({
    queryKey: ['analytics-price-dist'],
    queryFn: () => apiRequest<any[]>('/analytics/price-distribution'),
  });

  const { data: engRes } = useQuery({
    queryKey: ['analytics-engagement'],
    queryFn: () => apiRequest<{ timeline: any[]; topEngaged: any[] }>('/analytics/engagement'),
  });

  const { data: searchRes } = useQuery({
    queryKey: ['analytics-search-insights'],
    queryFn: () =>
      apiRequest<{
        topSearches: Array<{ term: string; searchCount: number; avgResults: number }>;
        zeroResultSearches: Array<{ term: string; missCount: number }>;
        totalSearchEvents: number;
      }>('/analytics/search-insights'),
  });

  const { data: customerRes } = useQuery({
    queryKey: ['analytics-customers', customerPage],
    queryFn: () =>
      apiRequest<{
        summary: {
          totalRegistered: number;
          activeAccounts: number;
          loggedInLast7Days: number;
          loggedInLast30Days: number;
          newLast30Days: number;
          totalWishlistedItems: number;
          totalComparedItems: number;
        };
        authTimeline: Array<{
          date: string;
          registrations: number;
          logins: number;
          deletions: number;
        }>;
        members: Array<{
          _id: string;
          name: string;
          username?: string;
          email: string;
          isActive: boolean;
          lastLoginAt?: string | null;
          createdAt: string;
          wishlistCount: number;
          compareCount: number;
        }>;
        pagination: PaginationMeta;
      }>(`/analytics/customers?page=${customerPage}&limit=10`),
  });

  const categories = catRes?.data ?? [];
  const invDist = invRes?.data?.distribution ?? [];
  const priceBands = priceRes?.data ?? [];
  const timeline = engRes?.data?.timeline ?? [];
  const searchInsights = searchRes?.data;
  const customerData = customerRes?.data;

  return (
    <div className="space-y-8">
      <div className="border-b border-border pb-6">
        <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
          MongoDB Aggregation Intelligence
        </p>
        <h1 className="font-display text-3xl font-bold mt-1">Catalog Analytics</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-border bg-card p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold">Price Band Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={priceBands}>
                <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
                <XAxis dataKey="band" stroke="var(--color-muted-foreground)" fontSize={11} />
                <YAxis stroke="var(--color-muted-foreground)" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--color-card)',
                    border: '1px solid var(--color-border)',
                    color: 'var(--color-foreground)',
                  }}
                />
                <Bar dataKey="count" name="Products" fill="var(--color-accent)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="border border-border bg-card p-5 space-y-4">
          <h2 className="font-display text-lg font-semibold">Visitor Engagement (30 Days)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timeline}>
                <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
                <XAxis dataKey="date" stroke="var(--color-muted-foreground)" fontSize={11} />
                <YAxis stroke="var(--color-muted-foreground)" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--color-card)',
                    border: '1px solid var(--color-border)',
                    color: 'var(--color-foreground)',
                  }}
                />
                <Line type="monotone" dataKey="views" stroke="var(--color-foreground)" name="Views" />
                <Line type="monotone" dataKey="enquiries" stroke="var(--color-accent)" name="Enquiry Clicks" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Category Table */}
      <div className="border border-border bg-card overflow-x-auto">
        <div className="p-4 border-b border-border">
          <h2 className="font-display text-lg font-semibold">Category Performance & Price Spread</h2>
        </div>
        <table className="w-full min-w-[640px] text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-[11px] font-mono uppercase text-muted-foreground">
              <th className="p-3.5">Category</th>
              <th className="p-3.5">Products</th>
              <th className="p-3.5">Avg Price</th>
              <th className="p-3.5">Min / Max</th>
              <th className="p-3.5">Units</th>
              <th className="p-3.5">Potential Retail Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border font-mono text-xs">
            {categories.map((c) => (
              <tr key={c.categorySlug}>
                <td className="p-3.5 font-sans font-medium text-sm">{c.categoryName}</td>
                <td className="p-3.5">{c.productCount}</td>
                <td className="p-3.5">{formatCurrency(c.avgPrice)}</td>
                <td className="p-3.5">
                  {formatCurrency(c.minPrice)} – {formatCurrency(c.maxPrice)}
                </td>
                <td className="p-3.5">{c.totalStockUnits}</td>
                <td className="p-3.5">{formatCurrency(c.potentialRetailValue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Inventory Distribution */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {invDist.map((bucket) => (
          <div key={bucket.status} className="min-w-0 overflow-hidden border border-border bg-card p-5 space-y-1 font-mono">
            <p className="text-xs uppercase text-muted-foreground">{bucket.status}</p>
            <p className="text-xl sm:text-2xl font-bold tabular-nums">{bucket.productCount} SKU(s)</p>
            <p className="text-xs text-muted-foreground break-words">
              {bucket.totalUnits} units · Cost {formatCurrency(bucket.costValuation)}
            </p>
          </div>
        ))}
      </div>

      {/* Search Demand & Zero-Result Catalog Gaps */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="font-display text-lg font-semibold">Top Visitor Search Terms</h2>
            <span className="text-xs font-mono text-muted-foreground">
              {searchInsights?.totalSearchEvents ?? 0} total searches
            </span>
          </div>
          <div className="divide-y divide-border text-sm">
            {(searchInsights?.topSearches ?? []).length === 0 ? (
              <p className="py-4 text-muted-foreground text-xs">
                No public search queries logged yet.
              </p>
            ) : (
              searchInsights?.topSearches.map((s) => (
                <div key={s.term} className="py-2.5 flex justify-between font-mono text-xs">
                  <span className="font-sans font-medium text-sm">"{s.term}"</span>
                  <span className="text-muted-foreground">
                    {s.searchCount}x · avg {s.avgResults} match(es)
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="font-display text-lg font-semibold">Zero-Result Search Gaps</h2>
            <span className="text-xs font-mono text-accent">Catalog Demand Gaps</span>
          </div>
          <div className="divide-y divide-border text-sm">
            {(searchInsights?.zeroResultSearches ?? []).length === 0 ? (
              <p className="py-4 text-muted-foreground text-xs">
                No zero-result search gaps detected.
              </p>
            ) : (
              searchInsights?.zeroResultSearches.map((z) => (
                <div key={z.term} className="py-2.5 flex justify-between font-mono text-xs">
                  <span className="font-sans font-medium text-sm">"{z.term}"</span>
                  <span className="text-danger">{z.missCount} missed search(es)</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Customer Registrations & Sign-In Activity */}
      <div className="space-y-6 pt-4 border-t border-border">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
              Member Accounts
            </p>
            <h2 className="font-display text-2xl font-bold mt-1">
              Customer Registrations &amp; Sign-In Activity
            </h2>
          </div>
          <span className="text-xs font-mono text-muted-foreground">
            {customerData?.summary.totalWishlistedItems ?? 0} Synced Wishlist Items ·{' '}
            {customerData?.summary.totalComparedItems ?? 0} Compared Items
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="border border-border bg-card p-4 font-mono">
            <span className="text-[11px] uppercase text-muted-foreground block">
              Total Registered
            </span>
            <span className="text-2xl font-bold mt-1 block">
              {customerData?.summary.totalRegistered ?? 0}
            </span>
          </div>
          <div className="border border-border bg-card p-4 font-mono">
            <span className="text-[11px] uppercase text-muted-foreground block">
              Logged In (7 Days)
            </span>
            <span className="text-2xl font-bold mt-1 block text-success">
              {customerData?.summary.loggedInLast7Days ?? 0}
            </span>
          </div>
          <div className="border border-border bg-card p-4 font-mono">
            <span className="text-[11px] uppercase text-muted-foreground block">
              Logged In (30 Days)
            </span>
            <span className="text-2xl font-bold mt-1 block">
              {customerData?.summary.loggedInLast30Days ?? 0}
            </span>
          </div>
          <div className="border border-border bg-card p-4 font-mono">
            <span className="text-[11px] uppercase text-muted-foreground block">
              New Signups (30 Days)
            </span>
            <span className="text-2xl font-bold mt-1 block text-accent">
              {customerData?.summary.newLast30Days ?? 0}
            </span>
          </div>
        </div>

        {(customerData?.authTimeline?.length ?? 0) > 0 && (
          <div className="border border-border bg-card p-5 space-y-4">
            <h3 className="font-display text-lg font-semibold">
              Daily Member Sign-Ins &amp; Registrations (30 Days)
            </h3>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={customerData?.authTimeline ?? []}>
                  <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
                  <XAxis dataKey="date" stroke="var(--color-muted-foreground)" fontSize={11} />
                  <YAxis stroke="var(--color-muted-foreground)" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--color-card)',
                      border: '1px solid var(--color-border)',
                      color: 'var(--color-foreground)',
                    }}
                  />
                  <Bar dataKey="logins" name="Sign-Ins" fill="var(--color-foreground)" />
                  <Bar dataKey="registrations" name="New Registrations" fill="var(--color-accent)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <div className="border border-border bg-card overflow-x-auto">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold">Registered Customer Directory</h3>
            <span className="text-xs font-mono text-muted-foreground">
              {customerData?.pagination.total ?? 0} customer(s)
            </span>
          </div>
          {(customerData?.members?.length ?? 0) === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              No registered member accounts yet.
            </p>
          ) : (
            <table className="w-full min-w-[680px] text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-border text-[11px] font-mono uppercase text-muted-foreground">
                  <th className="p-3.5">Member</th>
                  <th className="p-3.5">User ID</th>
                  <th className="p-3.5">Wishlist</th>
                  <th className="p-3.5">Compare</th>
                  <th className="p-3.5">Last Sign-In</th>
                  <th className="p-3.5">Joined</th>
                  <th className="p-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono text-xs">
                {customerData?.members.map((m) => (
                  <tr key={m._id}>
                    <td className="p-3.5 font-sans">
                      <p className="font-medium text-sm">{m.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{m.email}</p>
                    </td>
                    <td className="p-3.5">@{m.username || '—'}</td>
                    <td className="p-3.5">{m.wishlistCount}</td>
                    <td className="p-3.5">{m.compareCount}</td>
                    <td className="p-3.5">{formatDate(m.lastLoginAt)}</td>
                    <td className="p-3.5">{formatDate(m.createdAt)}</td>
                    <td className="p-3.5">
                      <StatusBadge
                        label={m.isActive ? 'Active' : 'Inactive'}
                        tone={m.isActive ? 'success' : 'danger'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <PaginationControls
          pagination={customerData?.pagination}
          onPageChange={setCustomerPage}
        />
      </div>
    </div>
  );
};
