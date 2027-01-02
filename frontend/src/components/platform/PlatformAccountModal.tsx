import React, { useState, useEffect, useRef, useCallback } from 'react';
import { PlatformAccountResponse, PlatformAccountRequest, PlatformType } from '../../types/platform';
import { ApiError } from '../../services/api/apiClient';
import { X, Layers, AlertCircle } from 'lucide-react';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';
import { runSingleSubmission, validatePlatformAccountForm } from '../../utils/platformAccountForm';

interface PlatformAccountModalProps {
  isOpen: boolean;
  initialAccount?: PlatformAccountResponse | null;
  existingPlatforms?: PlatformType[];
  preferredPlatform?: PlatformType | null;
  isLoading?: boolean;
  onClose: () => void;
  onSubmit: (data: PlatformAccountRequest) => Promise<void>;
}

const PLATFORM_OPTIONS: { value: PlatformType; label: string; handlePlaceholder: string; profilePlaceholder: string }[] = [
  { value: 'LEETCODE', label: 'LeetCode', handlePlaceholder: 'e.g. tourist, neal_wu', profilePlaceholder: 'https://leetcode.com/u/username/' },
  { value: 'CODEFORCES', label: 'Codeforces', handlePlaceholder: 'e.g. tourist, neal_wu', profilePlaceholder: 'https://codeforces.com/profile/username' },
  { value: 'CODECHEF', label: 'CodeChef', handlePlaceholder: 'e.g. gennady.korotkevich', profilePlaceholder: 'https://www.codechef.com/users/username' },
  { value: 'ATCODER', label: 'AtCoder', handlePlaceholder: 'e.g. tourist, chokudai', profilePlaceholder: 'https://atcoder.jp/users/username' },
  { value: 'GEEKSFORGEEKS', label: 'GeeksforGeeks', handlePlaceholder: 'e.g. your-gfg-handle', profilePlaceholder: 'https://www.geeksforgeeks.org/profile/username' },
  { value: 'CODE360', label: 'Code360 (CodeStudio)', handlePlaceholder: 'e.g. your-code360-handle', profilePlaceholder: 'https://www.naukri.com/code360/profile/username' },
  { value: 'HACKERRANK', label: 'HackerRank', handlePlaceholder: 'e.g. your-hackerrank-handle', profilePlaceholder: 'https://www.hackerrank.com/profile/username' },
  { value: 'INTERVIEWBIT', label: 'InterviewBit', handlePlaceholder: 'e.g. your-interviewbit-handle', profilePlaceholder: 'https://www.interviewbit.com/profile/username/' },
  { value: 'HACKEREARTH', label: 'HackerEarth', handlePlaceholder: 'e.g. your-hackerearth-handle', profilePlaceholder: 'https://www.hackerearth.com/@username' },
  { value: 'ALGOMASTER', label: 'AlgoMaster (link-only)', handlePlaceholder: 'e.g. your-algomaster-name', profilePlaceholder: 'https://algomaster.io/profile/...' },
];

const getPlatformOption = (value: PlatformType) =>
  PLATFORM_OPTIONS.find((option) => option.value === value) ?? PLATFORM_OPTIONS[0];

export const PlatformAccountModal: React.FC<PlatformAccountModalProps> = ({
  isOpen,
  initialAccount,
  existingPlatforms = [],
  preferredPlatform = null,
  isLoading = false,
  onClose,
  onSubmit,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const isEdit = !!initialAccount;

  const [platform, setPlatform] = useState<PlatformType>('LEETCODE');
  const [username, setUsername] = useState<string>('');
  const [profileUrl, setProfileUrl] = useState<string>('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const closeIfIdle = useCallback(() => {
    if (!isLoading && !submittingRef.current) onClose();
  }, [isLoading, onClose]);

  useEffect(() => {
    if (initialAccount) {
      setPlatform(initialAccount.platform);
      setUsername(initialAccount.username);
      setProfileUrl(initialAccount.profileUrl || '');
    } else {
      // Pick first unlinked platform if available
      const available = preferredPlatform && !existingPlatforms.includes(preferredPlatform)
        ? preferredPlatform
        : PLATFORM_OPTIONS.find((p) => !existingPlatforms.includes(p.value))?.value;
      setPlatform(available || 'LEETCODE');
      setUsername('');
      setProfileUrl('');
    }
    setFieldErrors({});
    setGeneralError(null);
  }, [initialAccount, isOpen, existingPlatforms, preferredPlatform]);

  useEffect(() => {
    const firstInvalidField = ['platform', 'username', 'profileUrl']
      .find((field) => fieldErrors[field]);
    if (firstInvalidField) {
      const fieldId = firstInvalidField === 'profileUrl'
        ? 'platform-account-profile-url'
        : `platform-account-${firstInvalidField}`;
      document.getElementById(fieldId)?.focus();
    }
  }, [fieldErrors]);

  useDialogAccessibility(isOpen, closeIfIdle, dialogRef);

  if (!isOpen) return null;

  const selectedPlatform = getPlatformOption(platform);
  const isLinkOnly = platform === 'ALGOMASTER';

  const home = new URL(selectedPlatform.profilePlaceholder).origin + (platform === 'CODE360' ? '/code360/profile' : '/');
  const changeIdentity = (value: string) => {
    setUsername(value);
    setProfileUrl('');
    setFieldErrors({});
    const input = value.trim();
    if (!input.includes('/')) return;
    try {
      const link = new URL(/^https?:\/\//i.test(input) ? input : 'https://' + input);
      const target = new URL(selectedPlatform.profilePlaceholder);
      const host = (url: URL) => url.hostname.replace(/^www\./,'');
      if (host(link) !== host(target) || link.username || link.password || link.port) throw Error();
      const path = link.pathname.replace(/\/+$/, '');
      const prefix = target.pathname.split('username')[0];
      let handle = path.startsWith(prefix) ? path.slice(prefix.length) : '';
      if (platform === 'GEEKSFORGEEKS') handle = path.match(/^\/(?:user|profile)\/([^/]+)$/)?.[1] || '';
      if (platform === 'ALGOMASTER') handle = path.match(/^\/(?:profile|u)\/([^/]+)$/)?.[1] || '';
      if ((platform === 'LEETCODE' || platform === 'HACKERRANK') && /^\/[\w.-]+$/.test(path) && !/^\/(profile|u|problems|contest|dashboard|practice|login|explore|discuss|submissions)$/.test(path)) handle = path.slice(1);
      if (!/^[a-zA-Z0-9_.-]{1,100}$/.test(handle) || /^\.{1,2}$/.test(handle)) throw Error();
      setUsername(handle);
      setProfileUrl(target.origin + path);
    } catch {
      setFieldErrors({username:'Paste a public ' + selectedPlatform.label + ' profile link or enter your handle.'});
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || submittingRef.current) return;
    setFieldErrors({});
    setGeneralError(null);

    const errors = validatePlatformAccountForm({ username, profileUrl }, platform);

    if (/[\s/:?#]/.test(username.trim())) errors.username = 'Check the profile link or enter your handle.';
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    try {
      const submitted = await runSingleSubmission(submittingRef, async () => {
        await onSubmit({
          platform,
          username: username.trim(),
          profileUrl: profileUrl.trim() || null,
        });
      });
      if (!submitted) return;
      onClose();
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          setGeneralError(`A ${platform} account is already connected.`);
        } else if (err.data?.details) {
          setFieldErrors(err.data.details);
        } else {
          setGeneralError('We could not save this platform account. Check the details and try again.');
        }
      } else {
        setGeneralError('We could not save this platform account. Check your connection and try again.');
      }
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 50,
        padding: '1rem',
        backdropFilter: 'blur(4px)',
      }}
      onClick={(event) => { if (event.target === event.currentTarget) closeIfIdle(); }}
    >
      <div
        className="card"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="platform-account-dialog-title"
        tabIndex={-1}
        style={{
          width: '100%',
          maxWidth: '480px',
          maxHeight: 'calc(100dvh - 2rem)',
          overflowY: 'auto',
          padding: 'clamp(1rem, 5vw, 2rem)',
          backgroundColor: 'var(--color-bg-card)',
          borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--color-border-subtle)',
          boxShadow: 'var(--shadow-card)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-primary-soft)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-primary)',
              }}
            >
              <Layers size={18} />
            </div>
            <h3 id="platform-account-dialog-title" style={{ fontSize: '1.25rem', fontWeight: 700 }}>
              {isEdit ? 'Edit Platform Account' : 'Connect Platform Account'}
            </h3>
          </div>
          <button
            onClick={closeIfIdle}
            aria-label="Close dialog"
            disabled={isLoading}
            className="btn btn-ghost"
            style={{ padding: '0.25rem', color: 'var(--color-text-muted)' }}
          >
            <X size={18} />
          </button>
        </div>

        {generalError && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: '1.25rem' }}>
            <AlertCircle size={16} />
            <span>{generalError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} aria-busy={isLoading}>
          {/* Platform Dropdown */}
          <div className="form-group">
            <label className="form-label" htmlFor="platform-account-platform">Platform</label>
            <select
              id="platform-account-platform"
              className="form-input"
              value={platform}
              onChange={(e) => { setPlatform(e.target.value as PlatformType); changeIdentity(''); }}
              disabled={isEdit || isLoading}
              aria-invalid={Boolean(fieldErrors.platform)}
              aria-describedby={fieldErrors.platform ? 'platform-account-platform-error' : undefined}
              style={{ cursor: isEdit ? 'not-allowed' : 'pointer' }}
            >
              {PLATFORM_OPTIONS.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  disabled={!isEdit && existingPlatforms.includes(opt.value)}
                >
                  {opt.label} {!isEdit && existingPlatforms.includes(opt.value) ? '(Already linked)' : ''}
                </option>
              ))}
            </select>
            {fieldErrors.platform && <div id="platform-account-platform-error" className="form-error" role="alert">{fieldErrors.platform}</div>}
          </div>

          <div className="kb-row" style={{marginBottom:14}}>
            <a className="kb-link" target="_blank" rel="noopener noreferrer" href={home}>Open {selectedPlatform.label} ↗</a>
            <small>Copy the public link from your profile.</small>
          </div>
          {/* Username */}
          <div className="form-group">
            <label className="form-label" htmlFor="platform-account-username">Handle or profile link *</label>
            <input
              id="platform-account-username"
              type="text"
              className="form-input"
              placeholder={selectedPlatform.profilePlaceholder}
              value={username}
              onChange={(e) => changeIdentity(e.target.value)}
              disabled={isLoading}
              maxLength={500}
              required
              aria-invalid={Boolean(fieldErrors.username)}
              aria-describedby={fieldErrors.username ? 'platform-account-username-error' : undefined}
            />
            {fieldErrors.username && <div id="platform-account-username-error" className="form-error" role="alert">{fieldErrors.username}</div>}
          </div>

          {/* Profile URL */}
          <div className="form-group">
            <label className="form-label" htmlFor="platform-account-profile-url">
              Profile URL {isLinkOnly ? '*' : '(optional)'}
            </label>
            <input
              id="platform-account-profile-url"
              type="url"
              className="form-input"
              placeholder={selectedPlatform.profilePlaceholder}
              value={profileUrl}
              onChange={(e) => {
                const value = e.target.value;
                if (!username.trim() && value.includes('/')) changeIdentity(value);
                else setProfileUrl(value);
              }}
              disabled={isLoading}
              maxLength={500}
              aria-invalid={Boolean(fieldErrors.profileUrl)}
              aria-describedby={fieldErrors.profileUrl ? 'platform-account-profile-url-error' : undefined}
            />
            {fieldErrors.profileUrl && <div id="platform-account-profile-url-error" className="form-error" role="alert">{fieldErrors.profileUrl}</div>}
            {isLinkOnly && !fieldErrors.profileUrl && (
              <div style={{ marginTop: '0.35rem', fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                AlgoMaster is link-only. A public profile URL is required; no statistics are fetched.
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={closeIfIdle}
              disabled={isLoading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isLoading}
            >
              {isLoading || submittingRef.current
                ? <><span className="spinner" aria-hidden="true" /><span>{isEdit ? 'Saving…' : 'Connecting…'}</span></>
                : isEdit ? 'Save Changes' : 'Connect Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
