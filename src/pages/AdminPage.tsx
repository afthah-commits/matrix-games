import { Bug, CheckCircle2, Lock, Megaphone, Trash2, Users } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AvatarBadge } from '../components/common/AvatarBadge';
import {
  deleteBugReport,
  listBugReports,
  listVisitors,
  markBugReportFixed,
  publishAnnouncement,
  subscribeAnnouncement,
  type BugReportRecord,
  type VisitorRecord,
} from '../services/communityService';

const EXPECTED_PIN = import.meta.env.VITE_ADMIN_PIN || '2121';

export function AdminPage() {
  const [pin, setPin] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');
  const [tab, setTab] = useState<'visitors' | 'bugs' | 'notice'>('visitors');

  const [visitors, setVisitors] = useState<VisitorRecord[]>([]);
  const [bugs, setBugs] = useState<BugReportRecord[]>([]);
  const [noticeText, setNoticeText] = useState('');
  const [activeNotice, setActiveNotice] = useState<string>('');
  const [savedToast, setSavedToast] = useState('');

  const refreshData = useCallback(async () => {
    const [v, b] = await Promise.all([listVisitors(), listBugReports()]);
    setVisitors(v);
    setBugs(b);
  }, []);

  useEffect(() => {
    if (!unlocked) return;
    void refreshData();
    const unsub = subscribeAnnouncement((ann) => {
      setActiveNotice(ann?.text || '');
      if (ann?.text) setNoticeText(ann.text);
    });
    return () => unsub();
  }, [refreshData, unlocked]);

  const handleUnlock = (e: FormEvent) => {
    e.preventDefault();
    if (pin.trim() === EXPECTED_PIN) {
      setUnlocked(true);
      setPinError('');
    } else {
      setPinError('Incorrect PIN');
    }
  };

  const handlePublishNotice = async (text: string | null) => {
    await publishAnnouncement(text);
    setSavedToast(text ? 'Announcement published live!' : 'Announcement cleared.');
    setTimeout(() => setSavedToast(''), 2000);
  };

  if (!unlocked) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-sm items-center justify-center px-4">
        <form
          onSubmit={handleUnlock}
          className="w-full rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-6 text-center shadow-[0_6px_0_#1E2433]"
        >
          <Lock className="mx-auto h-9 w-9 text-[#1D4E89]" />
          <h1 className="font-display mt-2 text-xl font-bold text-[#1E2433]">
            Admin Bench Access
          </h1>
          <p className="mt-1 text-xs font-medium text-[#1E2433]/60">
            Enter 4-digit Admin PIN
          </p>
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            data-testid="admin-pin-input"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="••••"
            className="mt-4 min-h-[48px] w-full rounded-2xl border-2 border-[#1E2433]/20 bg-[#FAF7F0] text-center font-display text-2xl font-bold tracking-[0.4em] text-[#1E2433] outline-none focus:border-[#2E6F40]"
          />
          {pinError ? (
            <p className="mt-2 text-xs font-bold text-[#D95D39]">{pinError}</p>
          ) : null}
          <button
            type="submit"
            data-testid="admin-pin-submit"
            className="btn-tactile mt-4 flex min-h-[46px] w-full items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#1D4E89] font-display text-sm font-bold text-white"
          >
            Unlock Admin
          </button>
        </form>
      </main>
    );
  }

  return (
    <main data-testid="admin-dashboard" className="mx-auto max-w-4xl space-y-4 px-4 py-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 shadow-[0_4px_0_#1E2433]">
        <div>
          <h1 className="font-display text-xl font-bold text-[#1E2433]">
            Matrix Games Admin
          </h1>
          <p className="text-xs font-semibold text-[#1E2433]/60">
            Visitors, Bug Reports &amp; Live Malayalam Announcement
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refreshData()}
          className="rounded-xl border border-[#1E2433]/20 bg-[#FAF7F0] px-3 py-1.5 text-xs font-bold text-[#1E2433]"
        >
          Refresh
        </button>
      </div>

      {/* 3 Tabs */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setTab('visitors')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border-2 text-xs font-bold ${
            tab === 'visitors'
              ? 'border-[#1E2433] bg-[#2E6F40] text-white'
              : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]'
          }`}
        >
          <Users className="h-4 w-4" />
          Visitors ({visitors.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('bugs')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border-2 text-xs font-bold ${
            tab === 'bugs'
              ? 'border-[#1E2433] bg-[#D95D39] text-white'
              : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]'
          }`}
        >
          <Bug className="h-4 w-4" />
          Bugs ({bugs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('notice')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border-2 text-xs font-bold ${
            tab === 'notice'
              ? 'border-[#1E2433] bg-[#1D4E89] text-white'
              : 'border-[#1E2433]/15 bg-[#FFFDF8] text-[#1E2433]'
          }`}
        >
          <Megaphone className="h-4 w-4" />
          Notice
        </button>
      </div>

      {tab === 'visitors' ? (
        <section className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 space-y-2.5">
          <h2 className="font-display text-base font-bold text-[#1E2433]">
            Total Visitors: {visitors.length}
          </h2>
          {visitors.length === 0 ? (
            <p className="text-xs text-[#1E2433]/60">No visitors logged yet.</p>
          ) : (
            <div className="space-y-2">
              {visitors.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] px-3 py-2"
                >
                  <div className="flex items-center gap-2.5">
                    <AvatarBadge avatar={v.avatar} size="sm" />
                    <div>
                      <p className="font-display text-sm font-bold text-[#1E2433]">{v.name}</p>
                      <p className="text-[11px] text-[#1E2433]/60">{v.device}</p>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-[#1D4E89]">
                    {new Date(v.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {tab === 'bugs' ? (
        <section className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 space-y-2.5">
          <h2 className="font-display text-base font-bold text-[#1E2433]">
            Bug Reports ({bugs.length})
          </h2>
          {bugs.length === 0 ? (
            <p className="text-xs text-[#1E2433]/60">No open bug reports.</p>
          ) : (
            <div className="space-y-2">
              {bugs.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#1E2433]/15 bg-[#FAF7F0] p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-[#E7F0FA] px-2 py-0.5 text-[10px] font-bold text-[#1D4E89]">
                        {b.gameTitle}
                      </span>
                      <span className="rounded-full bg-[#FCECE7] px-2 py-0.5 text-[10px] font-bold text-[#D95D39]">
                        {b.category}
                      </span>
                      {b.status === 'fixed' ? (
                        <span className="rounded-full bg-[#E8F3EB] px-2 py-0.5 text-[10px] font-bold text-[#2E6F40]">
                          Fixed ✅
                        </span>
                      ) : null}
                    </div>
                    {b.note ? (
                      <p className="mt-1 text-xs font-semibold text-[#1E2433]">{b.note}</p>
                    ) : null}
                    <p className="mt-0.5 text-[10px] text-[#1E2433]/55">
                      By {b.reporterName} &bull; {new Date(b.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {b.status !== 'fixed' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          await markBugReportFixed(b.id);
                          await refreshData();
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#2E6F40]/40 bg-[#E8F3EB] px-2.5 py-1.5 text-xs font-bold text-[#2E6F40]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Fixed ✅
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteBugReport(b.id);
                        await refreshData();
                      }}
                      aria-label="Delete bug report"
                      className="rounded-xl border border-[#D95D39]/30 bg-[#FCECE7] p-1.5 text-[#D95D39]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {tab === 'notice' ? (
        <section className="rounded-3xl border-2 border-[#1E2433] bg-[#FFFDF8] p-4 space-y-3">
          <h2 className="font-display text-base font-bold text-[#1E2433]">
            Live Announcement Banner
          </h2>
          {activeNotice ? (
            <p className="rounded-xl bg-[#FFF4CE] px-3 py-2 text-xs font-bold text-[#9B6B0D]">
              Currently Live: {activeNotice}
            </p>
          ) : null}
          <input
            type="text"
            maxLength={140}
            value={noticeText}
            onChange={(e) => setNoticeText(e.target.value)}
            placeholder="ഉദാ: പുതിയ പാമ്പും കോണിയും കളി വന്നു! 🎉"
            className="min-h-[46px] w-full rounded-2xl border-2 border-[#1E2433]/20 bg-[#FAF7F0] px-3.5 text-sm font-semibold text-[#1E2433] outline-none focus:border-[#1D4E89]"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handlePublishNotice(noticeText)}
              className="btn-tactile flex min-h-[44px] flex-1 items-center justify-center rounded-2xl border-2 border-[#1E2433] bg-[#2E6F40] font-display text-sm font-bold text-white"
            >
              Publish Banner
            </button>
            <button
              type="button"
              onClick={() => {
                setNoticeText('');
                void handlePublishNotice(null);
              }}
              className="min-h-[44px] rounded-2xl border border-[#1E2433]/20 bg-[#FAF7F0] px-4 text-xs font-bold text-[#D95D39]"
            >
              Clear
            </button>
          </div>
          {savedToast ? (
            <p className="text-xs font-bold text-[#2E6F40]">{savedToast}</p>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
