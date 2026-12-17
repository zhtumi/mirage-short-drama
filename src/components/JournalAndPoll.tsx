import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Heart,
  KeyRound,
  MessageSquare,
  Send,
  Vote,
} from 'lucide-react';
import type { CurrentUser, JournalPost, PatronPoll, TierId } from '../types/site';
import { TIER_META, getTierBadgeStyle } from '../lib/tiers';

interface JournalAndPollProps {
  posts: JournalPost[];
  poll: PatronPoll;
  user: CurrentUser | null;
  onLikePost: (postId: string) => Promise<void>;
  onAddComment: (postId: string, text: string, author?: string) => Promise<void>;
  onVotePoll: (optionId: string) => Promise<void>;
  onJoinTier: (tierId: Exclude<TierId, 'free'>) => void;
}

export function JournalAndPoll({
  posts,
  poll,
  user,
  onLikePost,
  onAddComment,
  onVotePoll,
  onJoinTier,
}: JournalAndPollProps) {
  const [expandedId, setExpandedId] = useState<string>(posts[0]?.id || '');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [guestName, setGuestName] = useState('');
  const [busyPostId, setBusyPostId] = useState<string | null>(null);
  const [votingId, setVotingId] = useState<string | null>(null);

  const handleCommentSubmit = async (postId: string) => {
    const text = (commentDrafts[postId] || '').trim();
    if (!text) return;
    setBusyPostId(postId);
    try {
      await onAddComment(postId, text, guestName || undefined);
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    } finally {
      setBusyPostId(null);
    }
  };

  const handleVote = async (optionId: string) => {
    if (!poll.canVote) {
      onJoinTier(poll.minTier === 'free' ? 'companion' : poll.minTier);
      return;
    }
    setVotingId(optionId);
    try {
      await onVotePoll(optionId);
    } finally {
      setVotingId(null);
    }
  };

  return (
    <section
      id="journal"
      className="border-y py-16 sm:py-24"
      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="font-mono-archive text-xs tracking-[0.22em] text-[var(--accent)] uppercase">
          03 · STUDIO JOURNAL & CO-CREATION
        </div>
        <div className="mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="font-serif-editorial text-2xl font-semibold text-[var(--text)] sm:text-3xl">
            暗房手记与选题共创
          </h2>
          <p className="max-w-md text-sm text-[var(--text-secondary)]">
            比起完美的公关稿，我更愿意在这里记录创作卡壳的夜晚、真实的调色试错，并邀请同行者决定下一期先拆解哪一份工程。
          </p>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          {/* Journal Posts List */}
          <div className="space-y-5 lg:col-span-8">
            {posts.map((post) => {
              const isOpen = expandedId === post.id;
              const tierMeta = TIER_META[post.minTier];

              return (
                <article key={post.id} className="editorial-card overflow-hidden rounded-3xl p-6 sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono-archive text-xs text-[var(--accent)]">
                        {post.number}
                      </span>
                      <span className="font-mono-archive text-xs text-[var(--text-muted)]">
                        {post.date} · {post.readTime}
                      </span>
                      <span
                        className="rounded-full border px-2.5 py-0.5 text-[11px]"
                        style={getTierBadgeStyle(post.minTier)}
                      >
                        {post.minTier === 'free'
                          ? '公开阅读'
                          : post.unlocked
                            ? `${tierMeta.name} · 已解锁`
                            : `${tierMeta.name}专属`}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {post.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full px-2.5 py-0.5 text-[11px] text-[var(--text-muted)]"
                          style={{ backgroundColor: 'var(--bg-subtle)' }}
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? '' : post.id)}
                    className="mt-3 block w-full text-left cursor-pointer"
                  >
                    <h3 className="font-serif-editorial text-xl font-semibold text-[var(--text)] transition-colors hover:text-[var(--accent)]">
                      {post.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                      {post.excerpt}
                    </p>
                  </button>

                  {/* Expanded Body */}
                  {isOpen && (
                    <div className="mt-5 border-t pt-5" style={{ borderColor: 'var(--border)' }}>
                      <div className="space-y-4 text-[14.5px] leading-[1.9] text-[var(--text-secondary)]">
                        {post.content.map((para, i) => (
                          <p key={i}>{para}</p>
                        ))}
                      </div>

                      {!post.unlocked && (
                        <div
                          className="mt-5 rounded-2xl border p-5"
                          style={{
                            borderColor: 'var(--accent-border)',
                            backgroundColor: 'var(--accent-soft)',
                          }}
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <div className="flex items-center gap-1.5 text-sm font-medium text-[var(--text)]">
                                <KeyRound className="h-4 w-4 text-[var(--accent)]" />
                                <span>余下正文为「{tierMeta.name}」及以上同行者手记</span>
                              </div>
                              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                加入后可完整阅读所有暗房复盘、分场大纲与历史周记。
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onJoinTier(
                                  post.minTier === 'free' ? 'lightkeeper' : post.minTier,
                                )
                              }
                              className="shrink-0 rounded-full px-4 py-2 text-xs font-medium cursor-pointer"
                              style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
                            >
                              成为{tierMeta.name}
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Comments section */}
                      <div className="mt-6 border-t pt-5" style={{ borderColor: 'var(--border)' }}>
                        <div className="text-xs font-medium text-[var(--text)]">
                          暗房留言 ({post.comments.length})
                        </div>

                        {post.comments.length > 0 && (
                          <div className="mt-3 space-y-3">
                            {post.comments.map((c) => (
                              <div
                                key={c.id}
                                className="rounded-2xl p-3.5 text-xs"
                                style={{ backgroundColor: 'var(--bg-subtle)' }}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium text-[var(--text)]">
                                      {c.author}
                                    </span>
                                    {c.tier !== 'free' && (
                                      <span
                                        className="rounded-full border px-2 py-0.5 text-[10px]"
                                        style={getTierBadgeStyle(c.tier)}
                                      >
                                        {TIER_META[c.tier].name} {c.memberNo || ''}
                                      </span>
                                    )}
                                  </div>
                                  <span className="font-mono-archive text-[10px] text-[var(--text-muted)]">
                                    {c.date}
                                  </span>
                                </div>
                                <p className="mt-2 leading-relaxed text-[var(--text-secondary)]">
                                  {c.text}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                          {!user && (
                            <input
                              type="text"
                              value={guestName}
                              onChange={(e) => setGuestName(e.target.value)}
                              placeholder="你的称呼（选填）"
                              className="rounded-xl border px-3 py-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)] sm:w-36"
                              style={{
                                borderColor: 'var(--border)',
                                backgroundColor: 'var(--bg-elevated)',
                              }}
                            />
                          )}
                          <div className="flex flex-1 gap-2">
                            <input
                              type="text"
                              value={commentDrafts[post.id] || ''}
                              onChange={(e) =>
                                setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleCommentSubmit(post.id);
                              }}
                              placeholder={
                                user
                                  ? `以 ${user.name} 身份留下一句想法...`
                                  : '写下你的观后感或想法...'
                              }
                              className="flex-1 rounded-xl border px-3.5 py-2 text-xs text-[var(--text)] outline-none focus:border-[var(--accent)]"
                              style={{
                                borderColor: 'var(--border)',
                                backgroundColor: 'var(--bg-elevated)',
                              }}
                            />
                            <button
                              type="button"
                              disabled={busyPostId === post.id}
                              onClick={() => handleCommentSubmit(post.id)}
                              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium disabled:opacity-50 cursor-pointer"
                              style={{ backgroundColor: 'var(--accent)', color: '#14110e' }}
                            >
                              <Send className="h-3.5 w-3.5" />
                              <span>发送</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div
                    className="mt-5 flex items-center justify-between border-t pt-4 text-xs text-[var(--text-muted)]"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => onLikePost(post.id)}
                        className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--terracotta)] cursor-pointer"
                      >
                        <Heart className="h-3.5 w-3.5" />
                        <span className="font-mono-archive">{post.likes}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? '' : post.id)}
                        className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--text)] cursor-pointer"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        <span className="font-mono-archive">{post.comments.length}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? '' : post.id)}
                      className="inline-flex items-center gap-1 text-[var(--accent)] cursor-pointer"
                    >
                      <span>{isOpen ? '收起正文' : post.unlocked ? '展开阅读' : '试读首段'}</span>
                      {isOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Sticky Right Column: Patron Poll */}
          <div className="lg:col-span-4">
            <div className="editorial-card sticky top-24 rounded-3xl p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 font-mono-archive text-[11px] tracking-wider text-[var(--accent)] uppercase">
                  <Vote className="h-3.5 w-3.5" />
                  <span>PATRON CO-CREATION POLL</span>
                </div>
                <span
                  className="rounded-full border px-2 py-0.5 text-[10px]"
                  style={getTierBadgeStyle(poll.minTier)}
                >
                  {TIER_META[poll.minTier].shortBadge}
                </span>
              </div>

              <h3 className="mt-3 font-serif-editorial text-lg font-semibold text-[var(--text)]">
                {poll.title}
              </h3>
              <p className="mt-1.5 text-xs text-[var(--text-muted)]">{poll.subtitle}</p>

              <div className="mt-5 space-y-3">
                {poll.options.map((opt) => {
                  const pct =
                    poll.totalVotes > 0 ? Math.round((opt.votes / poll.totalVotes) * 100) : 0;
                  const chosen = poll.userVote === opt.id;

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={votingId === opt.id}
                      onClick={() => handleVote(opt.id)}
                      className="relative w-full overflow-hidden rounded-2xl border p-3.5 text-left transition-all hover:border-[var(--accent-border)] cursor-pointer"
                      style={{
                        borderColor: chosen ? 'var(--accent-border)' : 'var(--border)',
                        backgroundColor: 'var(--bg-elevated)',
                      }}
                    >
                      {/* Progress fill behind option */}
                      <div
                        className="pointer-events-none absolute inset-y-0 left-0 transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: chosen ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                        }}
                      />

                      <div className="relative flex items-start justify-between gap-3">
                        <span className="text-xs leading-relaxed font-medium text-[var(--text)]">
                          {opt.label}
                        </span>
                        <span className="shrink-0 font-mono-archive text-xs font-medium text-[var(--accent)]">
                          {pct}%
                        </span>
                      </div>

                      <div className="relative mt-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                        <span className="font-mono-archive">{opt.votes} 票</span>
                        {chosen && (
                          <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                            <Check className="h-3 w-3" />
                            <span>你已选择</span>
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div
                className="mt-5 rounded-2xl border p-3.5 text-xs leading-relaxed text-[var(--text-secondary)]"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-subtle)' }}
              >
                {poll.canVote ? (
                  <span>
                    你当前拥有投票权，随时可以点击上方任意选项表达偏好（共{' '}
                    <strong className="font-mono-archive text-[var(--text)]">
                      {poll.totalVotes}
                    </strong>{' '}
                    位同行者已参与）。
                  </span>
                ) : (
                  <span>
                    所有人均可实时查看票数；成为「{TIER_META[poll.minTier].name}」后即可投出你的共创一票，直接影响下期制作顺序。
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
