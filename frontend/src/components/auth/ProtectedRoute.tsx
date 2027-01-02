import { useProfile } from '../../hooks/useProfile';
import { EducationFields, educationValues, useVisibleScreen } from '../profile/EducationFields';
import { UserRound } from 'lucide-react';
import React from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { SessionValidationNotice } from './SessionValidationNotice';

interface ProtectedRouteProps {
  children?: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading, sessionUnavailable, user } = useAuth();
  const location = useLocation();

  if (isLoading && !sessionUnavailable) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'var(--color-bg-base)',
          color: 'var(--color-text-secondary)',
          gap: '1rem',
        }}
      >
        <div
          className="spinner"
          style={{ width: '2rem', height: '2rem', borderTopColor: 'var(--color-primary)' }}
        />
        <span style={{ fontSize: '0.875rem' }}>Authenticating session...</span>
      </div>
    );
  }

  if (sessionUnavailable) {
    return (
      <main
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
          backgroundColor: 'var(--color-bg-base)',
        }}
      >
        <div style={{ width: '100%', maxWidth: '34rem' }}>
          <SessionValidationNotice />
          <p style={{ textAlign: 'center', marginTop: '1rem' }}>
            <Link to="/login" state={{ from: location }}>
              Continue to sign in
            </Link>
          </p>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <ProfileGate key={user?.id}>{children}</ProfileGate>;
};

function ProfileGate({ children }: ProtectedRouteProps) {
  const { user, logout } = useAuth();
  const { loading, saving, saveProfile, isInitialSetup, error, fetchProfile } = useProfile();
  const screen = useVisibleScreen(isInitialSetup);
  const [message, setMessage] = React.useState('');
  if (loading)
    return (
      <main className="kb-setup" role="status">
        Opening your profile…
      </main>
    );
  if (error)
    return (
      <main className="kb-setup">
        <div role="alert">
          <p>Could not load your profile.</p>
          <button className="btn btn-secondary" onClick={() => void fetchProfile()}>
            Try again
          </button>
          <button className="btn btn-secondary" onClick={logout}>
            Sign out
          </button>
        </div>
      </main>
    );
  if (!isInitialSetup) return <>{children}</>;
  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const fields = new FormData(event.currentTarget);
    const value = (key: string) => String(fields.get(key) ?? '').trim();
    if (!value('name')) {
      setMessage('Please add a display name.');
      return;
    }
    setMessage('');
    try {
      await saveProfile({
        username: value('username').toLowerCase(),
        displayName: value('name'),
        ...educationValues(fields),
        indexable: false,
      });
    } catch (e: any) {
      setMessage(e?.data?.details?.username || e?.message || 'Could not save. Please try again.');
    }
  }
  return (
    <div className="ed-screen ed-setup" ref={screen}>
      <main className="ed-frame">
        <form className="ed-form" onSubmit={create}>
          <div className="ed-body">
            <span className="kb-kicker">
              <UserRound size={16} /> KodBTW · Profile setup
            </span>
            <h1>Create your developer profile</h1>
            <p>Choose a public name and profile link. Search indexing is off by default.</p>
            <label className="form-label">
              Display name
              <input
                className="form-input"
                name="name"
                autoComplete="name"
                defaultValue={user?.name ?? ''}
                required
                maxLength={100}
              />
            </label>
            <label className="form-label">
              Username
              <input
                className="form-input"
                name="username"
                autoComplete="username"
                required
                minLength={3}
                maxLength={50}
                pattern="[A-Za-z0-9_\-]{3,50}"
                title="Use 3–50 letters, digits, underscores or hyphens"
                placeholder="your_handle"
              />
            </label>
            <h3>Education &amp; location</h3>
            <small>
              Optional. College, city and graduation year can appear publicly. Region filters can show you to
              other group members.
            </small>
            <EducationFields />
          </div>
          <footer>
            {message && <small role="alert">{message}</small>}
            <button type="button" onClick={logout} disabled={saving}>
              Sign out
            </button>
            <button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Create profile & continue'}
            </button>
          </footer>
        </form>
      </main>
    </div>
  );
}
