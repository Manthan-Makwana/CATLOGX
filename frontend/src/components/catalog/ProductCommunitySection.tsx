import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Star, MessageSquare, CheckCircle2, Send } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../ui/ToastProvider';
import {
  fetchProductCommunity,
  submitProductReview,
  submitProductQuestion,
} from '../../services/engagementApi';
import { formatDate } from '../../utils/format';
import { Button, FormField, inputBaseClass, StatusBadge } from '../ui/Primitives';

export const ProductCommunitySection: React.FC<{ slug: string }> = ({ slug }) => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<'reviews' | 'qa'>('reviews');
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [questionText, setQuestionText] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['product-community', slug],
    queryFn: () => fetchProductCommunity(slug),
    enabled: Boolean(slug),
  });

  const community = data?.data;

  const reviewMut = useMutation({
    mutationFn: () =>
      submitProductReview(slug, {
        rating,
        title: reviewTitle.trim(),
        comment: reviewComment.trim(),
      }),
    onSuccess: () => {
      showToast('Your review has been published', 'success');
      setReviewTitle('');
      setReviewComment('');
      void queryClient.invalidateQueries({ queryKey: ['product-community', slug] });
      void queryClient.invalidateQueries({ queryKey: ['public-product', slug] });
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Failed to publish review', 'error');
    },
  });

  const questionMut = useMutation({
    mutationFn: () => submitProductQuestion(slug, questionText.trim()),
    onSuccess: () => {
      showToast('Question posted — our team will reply shortly', 'success');
      setQuestionText('');
      void queryClient.invalidateQueries({ queryKey: ['product-community', slug] });
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Could not post question', 'error');
    },
  });

  const totalReviews = community?.reviewCount ?? 0;

  return (
    <section id="community" className="pt-12 border-t border-border space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.14em] text-accent">
            Verified Member Feedback
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Reviews & Product Q&A
          </h2>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('reviews')}
            className={`min-h-[40px] px-4 border text-xs font-mono uppercase tracking-[0.08em] ${
              tab === 'reviews'
                ? 'border-accent bg-accent text-accent-foreground font-semibold'
                : 'border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            Reviews ({totalReviews})
          </button>
          <button
            type="button"
            onClick={() => setTab('qa')}
            className={`min-h-[40px] px-4 border text-xs font-mono uppercase tracking-[0.08em] ${
              tab === 'qa'
                ? 'border-accent bg-accent text-accent-foreground font-semibold'
                : 'border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            Questions & Answers ({community?.questions.length ?? 0})
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="h-40 bg-card border border-border animate-pulse" />
      ) : tab === 'reviews' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Rating Summary + Write Review */}
          <div className="lg:col-span-5 space-y-6">
            <div className="border border-border bg-card p-6 space-y-4">
              <div className="flex items-baseline gap-4">
                <span className="font-display text-5xl font-bold">
                  {totalReviews > 0 ? (community?.averageRating ?? 0).toFixed(1) : '—'}
                </span>
                <div>
                  <div className="flex items-center gap-1 text-accent">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className="w-4 h-4"
                        fill={
                          n <= Math.round(community?.averageRating ?? 0) ? 'currentColor' : 'none'
                        }
                      />
                    ))}
                  </div>
                  <p className="text-xs font-mono text-muted-foreground mt-1">
                    Based on {totalReviews} verified review{totalReviews === 1 ? '' : 's'}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 pt-2">
                {[5, 4, 3, 2, 1].map((star) => {
                  const count = community?.ratingBreakdown?.[star] ?? 0;
                  const pct = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
                  return (
                    <div key={star} className="flex items-center gap-3 text-xs font-mono">
                      <span className="w-8">{star} ★</span>
                      <div className="flex-1 h-2 bg-muted overflow-hidden">
                        <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-8 text-right text-muted-foreground">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border border-border bg-card p-6 space-y-4">
              <h3 className="font-display text-lg font-semibold">Write a Review</h3>
              {!user ? (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    Sign in with your CatalogX account to leave a verified product rating.
                  </p>
                  <Link to="/login">
                    <Button variant="secondary" size="sm">
                      Sign In to Review
                    </Button>
                  </Link>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    reviewMut.mutate();
                  }}
                  className="space-y-3"
                >
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-[0.08em] text-muted-foreground mb-1.5">
                      Rating
                    </label>
                    <div className="flex gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          aria-label={`Rate ${star} stars`}
                          className={`w-10 h-10 border flex items-center justify-center transition-colors ${
                            star <= rating
                              ? 'border-accent text-accent bg-accent/10'
                              : 'border-border text-muted-foreground'
                          }`}
                        >
                          <Star
                            className="w-4 h-4"
                            fill={star <= rating ? 'currentColor' : 'none'}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <FormField label="Headline (Optional)" htmlFor="rev-title">
                    <input
                      id="rev-title"
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      placeholder="Summary of your experience"
                      className={inputBaseClass}
                    />
                  </FormField>
                  <FormField label="Review *" htmlFor="rev-comment">
                    <textarea
                      id="rev-comment"
                      required
                      minLength={4}
                      rows={3}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Build quality, finish accuracy, ergonomics..."
                      className="w-full bg-input border border-border p-3 text-sm focus:outline-none focus:border-accent"
                    />
                  </FormField>
                  <Button type="submit" variant="filled" loading={reviewMut.isPending}>
                    Publish Review
                  </Button>
                </form>
              )}
            </div>
          </div>

          {/* Review List */}
          <div className="lg:col-span-7 space-y-4">
            {!community?.reviews.length ? (
              <div className="border border-border bg-card p-8 text-center">
                <p className="text-sm text-muted-foreground">
                  No reviews yet. Be the first member to evaluate this item.
                </p>
              </div>
            ) : (
              community.reviews.map((rev) => (
                <article key={rev._id} className="border border-border bg-card p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-0.5 text-accent">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className="w-3.5 h-3.5"
                            fill={n <= rev.rating ? 'currentColor' : 'none'}
                          />
                        ))}
                      </div>
                      <span className="text-xs font-mono font-semibold">{rev.authorName}</span>
                      {rev.authorUsername && (
                        <span className="text-[11px] font-mono text-muted-foreground">
                          @{rev.authorUsername}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-muted-foreground">
                      {formatDate(rev.createdAt)}
                    </span>
                  </div>
                  {rev.title && <h4 className="font-display font-semibold">{rev.title}</h4>}
                  <p className="text-sm text-foreground/90 leading-relaxed">{rev.comment}</p>
                </article>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 border border-border bg-card p-6 space-y-4 h-fit">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-accent" />
              <h3 className="font-display text-lg font-semibold">Ask a Pre-Purchase Question</h3>
            </div>
            {!user ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Sign in to ask technical specification, warranty, or lead-time questions.
                </p>
                <Link to="/login">
                  <Button variant="secondary" size="sm">
                    Sign In to Ask
                  </Button>
                </Link>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  questionMut.mutate();
                }}
                className="space-y-3"
              >
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="Ask about finish care, warranty coverage, custom sizing..."
                  className="w-full bg-input border border-border p-3 text-sm focus:outline-none focus:border-accent"
                />
                <Button type="submit" variant="filled" loading={questionMut.isPending}>
                  <Send className="w-4 h-4" /> Post Question
                </Button>
              </form>
            )}
          </div>

          <div className="lg:col-span-7 space-y-4">
            {!community?.questions.length ? (
              <div className="border border-border bg-card p-8 text-center">
                <p className="text-sm text-muted-foreground">
                  No questions asked yet for this product.
                </p>
              </div>
            ) : (
              community.questions.map((q) => (
                <article key={q._id} className="border border-border bg-card p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono text-muted-foreground">
                    <span>Asked by {q.authorName}</span>
                    <span>{formatDate(q.createdAt)}</span>
                  </div>
                  <p className="font-medium text-sm">Q: {q.question}</p>
                  {q.answer ? (
                    <div className="bg-muted/40 border-l-2 border-accent p-3 space-y-1">
                      <div className="flex items-center gap-2">
                        <StatusBadge label="Verified Brand Reply" tone="accent" />
                        {q.answeredByName && (
                          <span className="text-[11px] font-mono text-muted-foreground">
                            by {q.answeredByName}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-foreground/90">{q.answer}</p>
                    </div>
                  ) : (
                    <p className="text-xs font-mono text-muted-foreground inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Awaiting studio response
                    </p>
                  )}
                </article>
              ))
            )}
          </div>
        </div>
      )}
    </section>
  );
};
