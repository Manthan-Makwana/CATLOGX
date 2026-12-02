import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, EyeOff, Eye, RefreshCw } from 'lucide-react';
import {
  fetchAdminCommunity,
  moderateAdminReview,
  updateAdminQuestion,
} from '../../services/engagementApi';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../components/ui/ToastProvider';
import { formatDate } from '../../utils/format';
import { Button, EmptyState, StatusBadge } from '../../components/ui/Primitives';

export const AdminCommunityPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'questions' | 'reviews'>('questions');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const canModerate = user?.role === 'admin' || user?.role === 'catalog_manager';

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin-community'],
    queryFn: fetchAdminCommunity,
  });

  const reviews = data?.data?.reviews ?? [];
  const questions = data?.data?.questions ?? [];

  const reviewMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'published' | 'hidden' }) =>
      moderateAdminReview(id, status),
    onSuccess: () => {
      showToast('Review visibility updated & product score recalculated', 'success');
      void queryClient.invalidateQueries({ queryKey: ['admin-community'] });
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Action failed', 'error'),
  });

  const questionMut = useMutation({
    mutationFn: (payload: { id: string; answer?: string; status?: 'published' | 'hidden' }) =>
      updateAdminQuestion(payload.id, { answer: payload.answer, status: payload.status }),
    onSuccess: () => {
      showToast('Q&A entry updated', 'success');
      void queryClient.invalidateQueries({ queryKey: ['admin-community'] });
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Action failed', 'error'),
  });

  const unansweredCount = questions.filter((q) => !q.answer && q.status === 'published').length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.12em] text-accent">
            Moderation &amp; Brand Replies
          </p>
          <h1 className="font-display text-3xl font-bold mt-1">Reviews &amp; Q&amp;A</h1>
        </div>
        <Button variant="secondary" loading={isFetching} onClick={() => void refetch()}>
          <RefreshCw className="w-4 h-4" /> Refresh
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('questions')}
          className={`min-h-[42px] px-4 border text-xs font-mono uppercase ${
            tab === 'questions'
              ? 'border-accent bg-accent text-accent-foreground font-semibold'
              : 'border-border text-muted-foreground hover:text-foreground'
          }`}
        >
          Product Questions ({questions.length}
          {unansweredCount > 0 ? ` · ${unansweredCount} open` : ''})
        </button>
        <button
          type="button"
          onClick={() => setTab('reviews')}
          className={`min-h-[42px] px-4 border text-xs font-mono uppercase ${
            tab === 'reviews'
              ? 'border-accent bg-accent text-accent-foreground font-semibold'
              : 'border-border text-muted-foreground hover:text-foreground'
          }`}
        >
          Verified Reviews ({reviews.length})
        </button>
      </div>

      {isLoading ? (
        <div className="h-44 bg-card border border-border animate-pulse" />
      ) : tab === 'questions' ? (
        questions.length === 0 ? (
          <EmptyState
            title="No customer questions yet"
            description="Pre-purchase product questions posted by customers will queue here for official replies."
          />
        ) : (
          <div className="space-y-4">
            {questions.map((q) => {
              const prod = typeof q.productId === 'object' ? q.productId : null;
              const draft = replyDrafts[q._id] ?? q.answer ?? '';
              return (
                <div key={q._id} className="border border-border bg-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-accent">
                        {prod ? `${prod.name} (${prod.sku})` : 'Product'}
                      </span>
                      <StatusBadge
                        label={q.status.toUpperCase()}
                        tone={q.status === 'published' ? 'success' : 'default'}
                      />
                      {q.answer ? (
                        <StatusBadge label="Answered" tone="accent" />
                      ) : (
                        <StatusBadge label="Awaiting Reply" tone="warning" />
                      )}
                    </div>
                    <span className="text-xs font-mono text-muted-foreground">
                      {q.authorName} · {formatDate(q.createdAt)}
                    </span>
                  </div>

                  <p className="text-sm font-medium">Q: {q.question}</p>

                  {canModerate && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <input
                        value={draft}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [q._id]: e.target.value }))
                        }
                        placeholder="Write official brand answer..."
                        className="flex-1 min-h-[42px] bg-input border border-border px-3 text-sm focus:outline-none focus:border-accent"
                      />
                      <Button
                        variant="filled"
                        size="sm"
                        loading={questionMut.isPending}
                        onClick={() => questionMut.mutate({ id: q._id, answer: draft.trim() })}
                      >
                        <CheckCircle2 className="w-4 h-4" /> Save Reply
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          questionMut.mutate({
                            id: q._id,
                            status: q.status === 'published' ? 'hidden' : 'published',
                          })
                        }
                      >
                        {q.status === 'published' ? (
                          <>
                            <EyeOff className="w-4 h-4" /> Hide
                          </>
                        ) : (
                          <>
                            <Eye className="w-4 h-4" /> Publish
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : reviews.length === 0 ? (
        <EmptyState
          title="No customer reviews yet"
          description="Published ratings and product reviews appear here for moderation."
        />
      ) : (
        <div className="border border-border bg-card divide-y divide-border">
          {reviews.map((rev) => {
            const prod = typeof rev.productId === 'object' ? rev.productId : null;
            return (
              <div key={rev._id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-accent">
                      {prod ? `${prod.name} (${prod.sku})` : 'Product'}
                    </span>
                    <span className="font-mono text-xs">{rev.rating} ★</span>
                    <StatusBadge
                      label={rev.status.toUpperCase()}
                      tone={rev.status === 'published' ? 'success' : 'default'}
                    />
                    <span className="text-xs font-mono text-muted-foreground">
                      {rev.authorName} · {formatDate(rev.createdAt)}
                    </span>
                  </div>
                  {rev.title && <p className="font-semibold text-sm">{rev.title}</p>}
                  <p className="text-sm text-muted-foreground">{rev.comment}</p>
                </div>

                {canModerate && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      reviewMut.mutate({
                        id: rev._id,
                        status: rev.status === 'published' ? 'hidden' : 'published',
                      })
                    }
                  >
                    {rev.status === 'published' ? 'Hide Review' : 'Restore Review'}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
