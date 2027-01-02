import React, { useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { ProfileResponse, ProfileRequest } from '../../types/profile';
import { ApiError } from '../../services/api/apiClient';
import { useDialogAccessibility } from '../../hooks/useDialogAccessibility';
import { EducationFields, educationValues, useVisibleScreen } from './EducationFields';

interface ProfileEditModalProps {
  isOpen: boolean;
  initialProfile: ProfileResponse | null;
  isLoading?: boolean;
  onClose: () => void;
  onSubmit: (data: ProfileRequest) => Promise<void>;
}
export function ProfileEditModal(props: ProfileEditModalProps) {
  return props.isOpen ? <Editor {...props} /> : null;
}
function Editor({ initialProfile: p, isLoading, onClose, onSubmit }: ProfileEditModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  const screen = useVisibleScreen(true);
  const [error, setError] = useState('');
  useDialogAccessibility(true, onClose, ref);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isLoading) return;
    setError('');
    const f = new FormData(e.currentTarget);
    const v = (key: string) => String(f.get(key) ?? '').trim();
    const indexable = f.has('indexable');
    try {
      await onSubmit({
        username: v('username').toLowerCase(),
        displayName: v('displayName'),
        bio: v('bio'),
        avatarUrl: v('avatarUrl'),
        githubUrl: v('githubUrl'),
        linkedinUrl: v('linkedinUrl'),
        portfolioUrl: v('portfolioUrl'),
        ...educationValues(f),
        indexable,
      });
      onClose();
    } catch (e) {
      const details = e instanceof ApiError ? Object.values(e.data?.details ?? {}).join(' ') : '';
      setError(
        details || (e instanceof Error ? e.message : 'Could not save your changes. Please try again.'),
      );
    }
  }
  return (
    <div className="ed-screen" ref={screen}>
      <div role="dialog" aria-modal="true" aria-labelledby="edit-title" ref={ref} className="ed-frame">
        <form className="ed-form" onSubmit={submit}>
          <header>
            <h2 id="edit-title">Edit profile</h2>
            <button type="button" aria-label="Close" disabled={isLoading} onClick={onClose}>
              <X size={20} />
            </button>
          </header>
          <div className="ed-body">
            <div className="ed-grid">
              <label>
                Display name
                <input
                  name="displayName"
                  autoComplete="name"
                  defaultValue={p?.displayName ?? ''}
                  maxLength={100}
                />
              </label>
              <label>
                Username
                <input
                  name="username"
                  required
                  autoComplete="username"
                  defaultValue={p?.username}
                  pattern="[a-zA-Z0-9_\-]{3,50}"
                  title="Use 3–50 letters, digits, underscores or hyphens"
                />
              </label>
            </div>
            <label>
              Bio
              <textarea name="bio" rows={2} maxLength={1000} defaultValue={p?.bio ?? ''} />
            </label>
            <h3>Education &amp; location</h3>
            <small>
              College, city and graduation year can appear on your public profile. Country and state are used
              for local rankings.
            </small>
            <EducationFields initial={p} />
            <h3>Photo &amp; links</h3>
            <div className="ed-grid">
              {(
                [
                  ['avatarUrl', 'Avatar'],
                  ['githubUrl', 'GitHub'],
                  ['linkedinUrl', 'LinkedIn'],
                  ['portfolioUrl', 'Portfolio'],
                ] as const
              ).map(([name, title]) => (
                <label key={name}>
                  {title} URL
                  <input
                    type="url"
                    autoComplete="off"
                    name={name}
                    pattern="https?://.+"
                    title="Use an http or https URL"
                    defaultValue={p?.[name] ?? ''}
                    maxLength={500}
                  />
                </label>
              ))}
            </div>
            <label className="ed-check">
              <input type="checkbox" name="indexable" defaultChecked={p?.indexable} />
              <span>Allow search engines to index my public profile</span>
            </label>
          </div>
          <footer>
            {error && <small role="alert">{error}</small>}
            <button type="button" disabled={isLoading} onClick={onClose}>
              Cancel
            </button>
            <button disabled={isLoading} type="submit">
              {isLoading ? 'Saving…' : 'Save changes'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
