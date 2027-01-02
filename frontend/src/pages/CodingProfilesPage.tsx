import { Link } from 'react-router-dom';
import React, { useState } from 'react';
import { AppNavbar } from '../components/layout/AppNavbar';
import { usePlatformAccounts } from '../hooks/usePlatformAccounts';
import { PlatformAccountModal } from '../components/platform/PlatformAccountModal';
import { PlatformStatsModal } from '../components/platform/PlatformStatsModal';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { PlatformAccountResponse, PlatformAccountRequest } from '../types/platform';
import { PlatformType } from '../types/platform';
import { getDashboardRefreshFeedback, getPlatformAvailabilityLabel } from '../utils/platformStatsSource';
import { getAccountConnectablePlatforms, getPlatformCapability } from '../config/platformCapabilities';
import { Edit2, ExternalLink, RefreshCw, Trash2, Search, PlusCircle } from 'lucide-react';
import { Mark } from './Workspace';
import { useSearchParams } from 'react-router-dom';

const SUPPORTED_PLATFORMS = getAccountConnectablePlatforms().map((capability) => ({
  platform: capability.accountPlatform,
  label: capability.displayName,
  capability,
}));

const getPlatformDisplayName = (platform: string) =>
  getPlatformCapability(platform)?.displayName ?? 'Coding platform';

const getSyncStatusLabel = (status: PlatformAccountResponse['syncStatus']) => {
  switch (status) {
    case 'NEVER_SYNCED':
      return 'Not synced yet';
    case 'RUNNING':
      return 'Sync in progress';
    case 'SUCCEEDED':
      return 'Sync completed';
    case 'FAILED':
      return 'Last attempt failed';
  }
};

export const CodingProfilesPage: React.FC = () => {
  const {
    accounts,
    loading,
    actionLoading,
    error,
    fetchAccounts,
    createAccount,
    updateAccount,
    deleteAccount,
    syncAccount,
  } = usePlatformAccounts();

  // Modal states
  const [isAccountModalOpen, setIsAccountModalOpen] = useState<boolean>(false);
  const [editingAccount, setEditingAccount] = useState<PlatformAccountResponse | null>(null);
  const [preferredPlatform, setPreferredPlatform] = useState<PlatformType | null>(null);

  const [statsModalAccount, setStatsModalAccount] = useState<PlatformAccountResponse | null>(null);

  const [deletingAccount, setDeletingAccount] = useState<PlatformAccountResponse | null>(null);
  const [initialSyncing, setInitialSyncing] = useState(false);
  const [refreshingAccountId, setRefreshingAccountId] = useState<number | null>(null);
  const [connectFeedback, setConnectFeedback] = useState<{
    type: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);

  const [search, filter] = useState('');
  const [params, setParams] = useSearchParams();
  const existingPlatforms = React.useMemo(() => accounts.map((a) => a.platform), [accounts]);

  const formatDate = (isoString: string) => {
    if (!isoString) return '—';
    try {
      const d = new Date(isoString);
      return isNaN(d.getTime())
        ? isoString
        : d.toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          });
    } catch {
      return isoString;
    }
  };

  const handleOpenCreate = (platform: PlatformType | null = null) => {
    setConnectFeedback(null);
    setEditingAccount(null);
    setPreferredPlatform(platform);
    setIsAccountModalOpen(true);
  };

  const handleOpenEdit = (acc: PlatformAccountResponse) => {
    setConnectFeedback(null);
    setEditingAccount(acc);
    setIsAccountModalOpen(true);
  };

  const handleSubmitAccount = async (request: PlatformAccountRequest) => {
    // Accept a public link pasted into the handle box, without forwarding query strings.
    const data = { ...request };
    const links: Partial<Record<PlatformType, RegExp>> = {
      CODE360: /^https?:\/\/(?:www\.)?naukri\.com\/code360\/profile\/([\w.-]+)\/?(?:[?#].*)?$/i,
      HACKEREARTH: /^https?:\/\/(?:www\.)?hackerearth\.com\/@([\w.-]+)\/?(?:[?#].*)?$/i,
      CODEFORCES: /^https?:\/\/(?:www\.)?codeforces\.com\/profile\/([\w.-]+)\/?(?:[?#].*)?$/i,
      GEEKSFORGEEKS: /^https?:\/\/(?:www\.)?geeksforgeeks\.org\/(?:user|profile)\/([\w.-]+)\/?(?:[?#].*)?$/i,
    };
    const match = links[data.platform]?.exec(data.username);
    if (match) data.username = match[1];
    if (data.platform === 'HACKEREARTH') data.username = data.username.replace(/^@(?=[\w.-])/, '');
    if (editingAccount) {
      await updateAccount(editingAccount.id, data);
      setConnectFeedback({
        type: 'success',
        message: `${getPlatformDisplayName(editingAccount.platform)} account updated.`,
      });
    } else {
      setConnectFeedback(null);
      const account = await createAccount(data);
      if (account.sourceStatus === 'SOURCE_PENDING' || account.sourceStatus === 'LINK_ONLY') {
        setConnectFeedback({
          type: account.sourceStatus === 'LINK_ONLY' ? 'success' : 'warning',
          message:
            account.sourceStatus === 'LINK_ONLY'
              ? `${getPlatformDisplayName(account.platform)} connected. Profile link saved; statistics are not tracked.`
              : `${getPlatformDisplayName(account.platform)} connected. Live statistics are currently unavailable.`,
        });
        return;
      }
      setInitialSyncing(true);
      try {
        await handleRefreshStats(account, true);
      } finally {
        setInitialSyncing(false);
      }
    }
  };

  const handleRefreshStats = async (account: PlatformAccountResponse, justConnected = false) => {
    if (account.sourceStatus === 'SOURCE_PENDING' || account.sourceStatus === 'LINK_ONLY') return;
    setConnectFeedback(null);
    setRefreshingAccountId(account.id);
    try {
      const result = await syncAccount(account.id);
      const feedback = getDashboardRefreshFeedback(result);
      setConnectFeedback({
        type: feedback.success ? 'success' : result.syncStatus.status === 'FAILED' ? 'error' : 'warning',
        message: `${justConnected ? `${getPlatformDisplayName(account.platform)} connected. ` : ''}${feedback.message}`,
      });
    } catch {
      // A failed refresh must not make an already-created account look unsaved.
      setConnectFeedback({
        type: 'error',
        message: `${justConnected ? `${getPlatformDisplayName(account.platform)} connected, but ` : ''}stats could not be refreshed. Try again shortly.`,
      });
    } finally {
      setRefreshingAccountId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingAccount) return;
    try {
      await deleteAccount(deletingAccount.id);
      setConnectFeedback({
        type: 'success',
        message: `${getPlatformDisplayName(deletingAccount.platform)} account disconnected.`,
      });
      setDeletingAccount(null);
    } catch {
      setConnectFeedback({
        type: 'error',
        message: 'We could not disconnect this account. Please try again.',
      });
    }
  };

  React.useEffect(() => {
    const match = SUPPORTED_PLATFORMS.find((p) => p.platform === params.get('connect'));
    if (loading || error || !match) return;
    const connected = accounts.find((a) => a.platform === match.platform);
    if (!connected) handleOpenCreate(match.platform);
    else if (connected.sourceStatus !== 'LINK_ONLY') setStatsModalAccount(connected);
    else filter(match.label);
    setParams({}, { replace: true });
  }, [params, loading, error, accounts, setParams]);

  const matches = SUPPORTED_PLATFORMS.filter((p) =>
    [p.label, accounts.find((a) => a.platform === p.platform)?.username].some((v) =>
      v?.toLowerCase().includes(search.trim().toLowerCase()),
    ),
  );
  const disabled = actionLoading || refreshingAccountId !== null || initialSyncing;
  return (
    <div className="studio">
      <AppNavbar />
      <main className="kb-main">
        <div className="kb-row">
          <div>
            <h1>Coding profiles</h1>
            <p>Manage public handles and sync your statistics.</p>
          </div>
          <button
            className="btn btn-primary"
            disabled={loading || disabled || accounts.length >= SUPPORTED_PLATFORMS.length}
            onClick={() => handleOpenCreate()}
          >
            <PlusCircle size={17} />
            Connect platform
          </button>
        </div>
        {connectFeedback && (
          <p role={connectFeedback.type === 'error' ? 'alert' : 'status'}>{connectFeedback.message}</p>
        )}
        {error && (
          <p role="alert">
            {error}{' '}
            <button className="btn btn-secondary" onClick={() => void fetchAccounts()}>
              Retry
            </button>
          </p>
        )}
        {loading ? (
          <p role="status">Loading coding profiles…</p>
        ) : (
          <>
            <div className="kb-row">
              <div className="kb-search">
                <Search size={16} />
                <input
                  type="search"
                  placeholder="Find a platform or handle"
                  aria-label="Find a platform or handle"
                  value={search}
                  onChange={(e) => filter(e.target.value)}
                />
              </div>
              <small>
                {accounts.length} of {SUPPORTED_PLATFORMS.length} connected · Handles are self-reported
              </small>
            </div>
            {!matches.length && (
              <p role="status">
                No matching profiles.{' '}
                <button className="btn btn-secondary" onClick={() => filter('')}>
                  Clear search
                </button>
              </p>
            )}
            {[true, false].map((linked) => {
              const group = matches.filter((p) => existingPlatforms.includes(p.platform) === linked);
              return (
                group.length > 0 && (
                  <section className="kb-panel ws-directory" key={String(linked)}>
                    <h2>
                      {linked ? 'Connected' : 'Available platforms'} · {group.length}
                    </h2>
                    {group.map(({ platform, capability: c, label }) => {
                      const acc = accounts.find((a) => a.platform === platform);
                      const url = acc ? (c.profileUrlFor?.(acc.username) ?? acc.profileUrl) : null;
                      const stats = acc && c.synchronizationEnabled && acc.sourceStatus !== 'LINK_ONLY';
                      return (
                        <div className="ws-source" key={platform}>
                          <Mark platform={platform} />
                          <div className="ws-handle">
                            <strong>{label}</strong>
                            {acc ? (
                              url && /^https?:\/\//i.test(url) ? (
                                <a href={url} rel="noreferrer" target="_blank">
                                  @{acc.username} <ExternalLink size={12} />
                                </a>
                              ) : (
                                <small>@{acc.username}</small>
                              )
                            ) : (
                              <small>{c.liveStatisticsAvailable ? 'Public statistics' : 'Link only'}</small>
                            )}
                          </div>
                          <div className="ws-note">
                            {acc ? (
                              <>
                                <small>
                                  {stats
                                    ? getSyncStatusLabel(acc.syncStatus)
                                    : getPlatformAvailabilityLabel(acc.platform, acc)}
                                  {stats && acc.lastSuccessAt ? ' · ' + formatDate(acc.lastSuccessAt) : ''}
                                </small>
                                {acc.syncStatus === 'FAILED' && (
                                  <small role="alert">
                                    {acc.lastSyncErrorMessage || 'Refresh failed. Try again later.'}
                                  </small>
                                )}
                              </>
                            ) : (
                              <small>
                                {c.supportedMetrics
                                  .map((metric) =>
                                    metric
                                      .replace(/([A-Z])/g, ' $1')
                                      .toLowerCase()
                                      .replace('total problems solved', 'solves')
                                      .replace('contests participated', 'contests'),
                                  )
                                  .filter((m) => !m.endsWith(' solved'))
                                  .join(' · ') || 'Save a link to your profile'}
                              </small>
                            )}
                            <details>
                              <summary>Data source</summary>
                              <small>{c.sourceDescription}</small>
                            </details>
                          </div>
                          {acc ? (
                            <div className="kb-actions">
                              {stats && (
                                <>
                                  <button
                                    className="btn btn-secondary"
                                    aria-label={'View ' + label + ' account stats'}
                                    onClick={() => setStatsModalAccount(acc)}
                                  >
                                    Stats
                                  </button>
                                  <button
                                    className="icon-button"
                                    disabled={disabled}
                                    aria-label={`Refresh ${acc.platform} stats`}
                                    title="Refresh stats"
                                    onClick={() => void handleRefreshStats(acc)}
                                  >
                                    <RefreshCw
                                      size={16}
                                      className={refreshingAccountId === acc.id ? 'st-spin' : ''}
                                    />
                                  </button>
                                </>
                              )}
                              <button
                                className="icon-button"
                                title="Edit account"
                                disabled={disabled}
                                aria-label={`Edit ${acc.platform} account`}
                                onClick={() => handleOpenEdit(acc)}
                              >
                                <Edit2 size={16} />
                              </button>
                              <button
                                className="icon-button"
                                title="Disconnect"
                                disabled={disabled}
                                aria-label={`Disconnect ${acc.platform} account`}
                                onClick={() => setDeletingAccount(acc)}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          ) : (
                            <button
                              className="btn btn-secondary"
                              disabled={disabled}
                              aria-label={'Connect ' + label}
                              onClick={() => handleOpenCreate(platform)}
                            >
                              Connect
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </section>
                )
              );
            })}
            <p>
              Already saving code?{' '}
              <Link to="/dashboard?view=practice&import=github">Browse GitHub solutions ↗</Link>
            </p>
          </>
        )}
      </main>
      {/* Account Create/Edit Modal */}
      <PlatformAccountModal
        isOpen={isAccountModalOpen}
        initialAccount={editingAccount}
        existingPlatforms={existingPlatforms}
        preferredPlatform={preferredPlatform}
        isLoading={actionLoading || initialSyncing}
        onClose={() => {
          setIsAccountModalOpen(false);
          setPreferredPlatform(null);
        }}
        onSubmit={handleSubmitAccount}
      />

      {/* Platform Stats Modal */}
      <PlatformStatsModal
        isOpen={!!statsModalAccount}
        accountId={statsModalAccount?.id ?? null}
        platformName={statsModalAccount?.platform || ''}
        username={statsModalAccount?.username || ''}
        onClose={() => setStatsModalAccount(null)}
      />

      {/* Disconnect Confirmation Modal */}
      <ConfirmModal
        isOpen={!!deletingAccount}
        title="Disconnect Platform"
        message={`Are you sure you want to disconnect ${deletingAccount?.platform} (@${deletingAccount?.username})? Its statistics will no longer be aggregated in your dashboard.`}
        confirmLabel="Disconnect"
        cancelLabel="Cancel"
        isDestructive={true}
        isLoading={actionLoading}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          if (!actionLoading) setDeletingAccount(null);
        }}
      />
    </div>
  );
};
