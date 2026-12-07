import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DigitalLetter } from './components/DigitalLetter';
import { LoadingScreen } from './components/LoadingScreen';
import { PlanningForm } from './components/PlanningForm';
import { useAuth } from './hooks/useAuth';
import { useInvitationSync } from './hooks/useInvitationSync';
import { AppShell } from './layouts/AppShell';
import { AuthPage } from './pages/AuthPage';
import { DistractionsPage } from './pages/DistractionsPage';
import { HomePage } from './pages/HomePage';
import { PairingPage } from './pages/PairingPage';
import { WallPage } from './pages/WallPage';
import type { NavTab } from './types';

function readInitialCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  return code ? code.trim().toUpperCase() : null;
}

function AppContent() {
  const { user, authReady, authError, signingIn, signInWithGoogle, logOut } = useAuth();
  const {
    profile,
    invitation,
    plan,
    role,
    loading,
    syncError,
    latestAlert,
    dismissAlert,
  } = useInvitationSync(authReady, user);

  const [pendingCode, setPendingCode] = useState<string | null>(() => readInitialCodeFromUrl());
  const [activeTab, setActiveTab] = useState<NavTab>('home');

  useEffect(() => {
    if (!role || !invitation) return;
    if (activeTab === 'planning' && (role !== 'organizer' || invitation.status !== 'accepted')) {
      setActiveTab('home');
    }
    if (activeTab === 'letter' && role === 'guest' && !invitation.planSent) {
      setActiveTab('home');
    }
  }, [activeTab, role, invitation]);

  const clearPendingCode = () => {
    setPendingCode(null);
    if (typeof window !== 'undefined' && window.location.search.includes('code=')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('code');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  };

  if (!authReady) {
    return <LoadingScreen label="Preparando 一日三秋…" />;
  }

  if (!user) {
    return (
      <AuthPage
        onSignIn={signInWithGoogle}
        signingIn={signingIn}
        authError={authError}
      />
    );
  }

  if (loading) {
    return <LoadingScreen label="Sincronizando tu espacio…" />;
  }

  if (syncError) {
    return (
      <div className="min-h-dvh bg-[#F7F4EF] flex items-center justify-center p-6">
        <div className="max-w-sm text-center space-y-4">
          <img
            src="/assets/aistudio/Girasol_dorado_sobre_fondo_negro_437ba984.png"
            alt="Girasol"
            className="w-14 h-14 mx-auto object-contain"
          />
          <p className="text-sm text-[#29252E]/80">{syncError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 py-2.5 rounded-full bg-[#F8E8A8] text-sm font-medium min-h-[44px]"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <AppShell
      user={user}
      profile={profile}
      role={role}
      invitation={invitation}
      plan={plan}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onLogOut={() => void logOut()}
      latestAlert={latestAlert}
      onDismissAlert={dismissAlert}
    >
      {!invitation || !role ? (
        <PairingPage
          user={user}
          initialCode={pendingCode}
          onClearInitialCode={clearPendingCode}
        />
      ) : activeTab === 'home' ? (
        <HomePage
          user={user}
          role={role}
          invitation={invitation}
          onNavigate={setActiveTab}
        />
      ) : activeTab === 'planning' && role === 'organizer' && invitation.status === 'accepted' ? (
        <PlanningForm
          user={user}
          invitation={invitation}
          existingPlan={plan}
          onSentSuccess={() => setActiveTab('letter')}
        />
      ) : activeTab === 'distractions' ? (
        <DistractionsPage
          key="distractions-entry"
          user={user}
          invitation={invitation}
        />
      ) : activeTab === 'wall' ? (
        <WallPage
          user={user}
          profile={profile}
          invitation={invitation}
        />
      ) : activeTab === 'letter' && plan && (role === 'organizer' || invitation.planSent) ? (
        <div className="py-2">
          <DigitalLetter
            data={plan}
            sentAt={plan.sentAt}
            isSent={plan.status === 'sent'}
            isPreview={plan.status === 'draft'}
          />
        </div>
      ) : (
        <HomePage
          user={user}
          role={role}
          invitation={invitation}
          onNavigate={setActiveTab}
        />
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
