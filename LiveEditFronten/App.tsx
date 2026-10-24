
import React, { useState, useEffect } from 'react';
import { useLogto } from '@logto/react';
import {
  getActiveProviderId,
  getProvider,
  listProviders,
  setActiveProviderId,
} from './services/ai';
import { AppMode, MediaAsset } from './types';
import { useTheme } from './context/ThemeContext';
import ChatInterface from './components/ChatInterface';
import LiveInterface from './components/LiveInterface';
import VideoGenerator from './components/VideoGenerator';
import ImageGenerator from './components/ImageGenerator';
import MediaSidebar from './components/MediaSidebar';
import LandingPage from './components/LandingPage';
import AuthForm from './components/AuthForm';
import { SubscriptionPlans } from './components/SubscriptionPlans';
import { PaymentModal } from './components/PaymentModal';
import { useSubscription } from './hooks/useSubscription';
import ProjectsView from './components/ProjectsView';
import WorkflowCanvas from './components/WorkflowCanvas';
import { apiFetch, requireBackendUrl, setAuthTokenGetter } from './services/api';

const aiProviders = listProviders();

declare global {
  interface AIStudio {
    hasSelectedApiKey: () => Promise<boolean>;
    openSelectKey: () => Promise<void>;
  }
  interface Window {
    aistudio?: AIStudio;
  }
}

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.CHAT);
  const [activeProviderId, setActiveProviderIdState] = useState(getActiveProviderId);
  const [providerAvailability, setProviderAvailability] = useState<'checking' | 'available' | 'unavailable'>('checking');
  const [availabilityError, setAvailabilityError] = useState('');
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [isSidebarOpen] = useState(true);
  const [showLanding, setShowLanding] = useState(true);
  const [showAuthForm, setShowAuthForm] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [authError, setAuthError] = useState('');
  const [isLogtoInitialized, setIsLogtoInitialized] = useState(false);
  const [showSubscriptionPlans, setShowSubscriptionPlans] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<{ id: number; name: string; price: number } | null>(null);
  const [showProjects, setShowProjects] = useState(false);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);

  const { subscription } = useSubscription(userEmail);
  const { theme, toggleTheme } = useTheme();
  const { isLoading, isAuthenticated, getIdToken, signOut } = useLogto();
  const activeProvider = getProvider(activeProviderId);

  useEffect(() => {
    let cancelled = false;
    setProviderAvailability('checking');
    setAvailabilityError('');
    getProvider(activeProviderId).isAvailable().then((available) => {
      if (!cancelled) {
        setProviderAvailability(available ? 'available' : 'unavailable');
      }
    }).catch((error: unknown) => {
      if (!cancelled) {
        setProviderAvailability('unavailable');
        setAvailabilityError(error instanceof Error ? error.message : 'Availability check failed.');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeProviderId]);

  useEffect(() => {
    setAuthTokenGetter(async () => (await getIdToken()) ?? null);
  }, [getIdToken]);

  useEffect(() => {
    if (!isLoading) {
      setIsLogtoInitialized(true);
    }
  }, [isLoading]);

  useEffect(() => {
    if (!isLogtoInitialized) return;
    if (!isAuthenticated) {
      setUserEmail('');
      setAuthError('');
      setShowLanding(true);
      return;
    }

    let cancelled = false;
    const loadLiveEditAccount = async () => {
      try {
        const token = await getIdToken();
        if (!token) {
          throw new Error('Your sign-in session is still initializing. Please try again.');
        }

        const response = await apiFetch(`${requireBackendUrl()}/api/auth/session`, {
          credentials: 'include',
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (response.status === 401) {
            throw new Error('Your sign-in session expired. Please sign in again.');
          }
          if (response.status === 403) {
            throw new Error(data.error || 'A verified email is required.');
          }
          throw new Error(data.error || 'Unable to set up your LiveEdit account.');
        }
        if (!data.email) {
          throw new Error('LiveEdit did not receive your account email. Please sign in again.');
        }
        if (!cancelled) {
          setUserEmail(data.email);
          setAuthError('');
          setShowLanding(false);
          setShowAuthForm(false);
        }
      } catch (error) {
        if (!cancelled) {
          setAuthError(error instanceof Error ? error.message : 'Sign-in failed.');
        }
      }
    };
    loadLiveEditAccount();
    return () => {
      cancelled = true;
    };
  }, [getIdToken, isAuthenticated, isLogtoInitialized]);

  const handleAddAsset = (asset: MediaAsset) => {
    setAssets(prev => [asset, ...prev]);
  };

  const handleModeChange = (newMode: AppMode) => {
    setMode(newMode);
  };

  const handleProviderChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const providerId = event.target.value;
    const provider = getProvider(providerId);
    setActiveProviderId(providerId);
    setActiveProviderIdState(providerId);
    if (!provider.capabilities.live && mode === AppMode.LIVE) {
      setMode(AppMode.CHAT);
    }
  };

  const handleLogout = async () => {
    await signOut(`${window.location.origin}/`);
    setUserEmail('');
    setShowLanding(true);
    setShowAuthForm(false);
    setShowProjects(false);
    setCurrentProjectId(null);
  };

  const handleSubscribe = async (planId: number) => {
    try {
      const response = await apiFetch(`${requireBackendUrl()}/api/payments/plans`, {
        credentials: 'include'
      });
      const plans = await response.json();
      const plan = plans.find((p: any) => p.id === planId);

      if (plan) {
        setSelectedPlan({ id: plan.id, name: plan.name, price: plan.price });
        setShowPaymentModal(true);
      }
    } catch (error) {
      console.error('Failed to fetch plan details:', error);
    }
  };

  const handleNavigateToProjects = () => {
    setShowProjects(true);
    setCurrentProjectId(null);
  };

  const handleOpenProject = (projectId: string) => {
    setCurrentProjectId(projectId);
    setShowProjects(false);
  };

  const handleBackFromWorkflow = () => {
    setCurrentProjectId(null);
    setShowProjects(true);
  };

  const handleBackFromProjects = () => {
    setShowProjects(false);
  };

  if (!isLogtoInitialized) {
    return <div className="min-h-screen bg-[#050505]" />;
  }

  if (isAuthenticated && !userEmail && !authError) {
    return <div className="min-h-screen bg-[#050505] text-white flex items-center justify-center">Signing in…</div>;
  }

  if (authError) {
    return (
      <div className="min-h-screen bg-[#050505] text-white flex flex-col items-center justify-center gap-4 p-6 text-center">
        <p>{authError}</p>
        <button onClick={() => void signOut(`${window.location.origin}/`)} className="text-[#00ff41] underline">Sign out and try again</button>
      </div>
    );
  }

  if (showLanding && !showAuthForm) {
    return <LandingPage onStart={() => setShowAuthForm(true)} />;
  }

  if (showLanding && showAuthForm && !isAuthenticated) {
    return <AuthForm onClose={() => setShowAuthForm(false)} />;
  }

  if (currentProjectId && !showProjects) {
    return (
      <WorkflowCanvas
        projectId={currentProjectId}
        onBack={handleBackFromWorkflow}
      />
    );
  }

  if (showProjects && !currentProjectId) {
    return (
      <ProjectsView
        userEmail={userEmail}
        onOpenProject={handleOpenProject}
        onBack={handleBackFromProjects}
      />
    );
  }

  if (showSubscriptionPlans) {
    return (
      <div className="min-h-screen editor-bg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-800">
          <h1 className="text-2xl font-bold">Subscription Plans</h1>
          <button
            onClick={() => setShowSubscriptionPlans(false)}
            className="px-4 py-2 text-sm text-neutral-400 hover:text-white transition-colors"
          >
            ← Back to App
          </button>
        </div>
        <SubscriptionPlans
          userEmail={userEmail}
          onSubscribe={handleSubscribe}
          currentPlan={subscription?.plan || undefined}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen editor-bg text-neutral-300 overflow-hidden">
      <header className="min-h-12 h-auto border-b border-neutral-800 bg-[#111] flex items-center justify-between px-4 py-1 z-50 shrink-0">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded bg-[#00ff41] flex items-center justify-center">
              <i className="fas fa-play text-[10px] text-black"></i>
            </div>
            <h1 className="text-sm font-bold tracking-tight uppercase text-white">Live Edit <span className="text-[#00ff41]">v2.5</span></h1>
          </div>

          <nav className="flex items-center">
            {[
              { id: AppMode.CHAT, label: 'Chat', icon: 'fa-message' },
              { id: AppMode.LIVE, label: 'Live AI', icon: 'fa-bolt' },
              { id: AppMode.IMAGE, label: 'Pulse', icon: 'fa-image' },
              { id: AppMode.GENERATE, label: 'Creative', icon: 'fa-sliders' }
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => handleModeChange(item.id)}
                disabled={item.id === AppMode.LIVE && !activeProvider.capabilities.live}
                aria-label={item.id === AppMode.LIVE && !activeProvider.capabilities.live
                  ? `${item.label}, unavailable with ${activeProvider.name}`
                  : item.label}
                title={item.id === AppMode.LIVE && !activeProvider.capabilities.live
                  ? `Live AI is not supported by ${activeProvider.name}. Select Gemini to use Live AI.`
                  : undefined}
                className={`px-4 h-12 text-[11px] font-bold uppercase tracking-widest border-x border-transparent transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
                  mode === item.id
                    ? 'bg-[#1a1a1a] text-white border-neutral-800 border-b-2 border-b-[#00ff41]'
                    : 'text-neutral-500 hover:text-neutral-300 hover:bg-[#1a1a1a]'
                }`}
              >
                <i className={`fas ${item.icon} mr-2`}></i>
                {item.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="ai-provider-select" className="sr-only">AI provider</label>
            <select
              id="ai-provider-select"
              value={activeProviderId}
              onChange={handleProviderChange}
              className="h-8 max-w-56 bg-[#1a1a1a] border border-neutral-700 px-2 text-[10px] font-mono text-neutral-200 focus:outline-none focus:border-[#00ff41]"
            >
              {aiProviders.map((provider) => (
                <option key={provider.id} value={provider.id}>{provider.name}</option>
              ))}
            </select>
            <div
              className="flex items-center gap-1.5 text-[9px] font-mono"
              aria-live="polite"
              title={availabilityError || (providerAvailability === 'unavailable'
                ? activeProviderId === 'gemma'
                  ? 'Set VITE_GEMINI_API_KEY and VITE_GEMMA_MODEL.'
                  : activeProviderId === 'gemma-ollama'
                    ? 'Start Ollama and pull the configured model.'
                    : 'Set VITE_GEMINI_API_KEY.'
                : undefined)}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${
                providerAvailability === 'available'
                  ? 'bg-[#00ff41]'
                  : providerAvailability === 'checking'
                    ? 'bg-amber-400 animate-pulse'
                    : 'bg-red-500'
              }`}></span>
              <span className="text-neutral-400">
                {providerAvailability === 'checking'
                  ? 'Checking'
                  : providerAvailability === 'available'
                    ? 'Available'
                    : 'Unavailable'}
              </span>
            </div>
            {providerAvailability === 'unavailable' && (
              <span className="max-w-44 truncate text-[9px] font-mono text-amber-400">
                {availabilityError || (activeProviderId === 'gemma'
                  ? 'Set API key and model ID'
                  : activeProviderId === 'gemma-ollama'
                    ? 'Start Ollama and pull the model'
                    : 'Set Gemini API key')}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 px-2 py-0.5 rounded bg-neutral-900 text-[10px] border border-neutral-800 font-mono">
            <span className="text-[8px] text-neutral-500">USER:</span>
            <span className="text-[10px] text-neutral-300 max-w-[120px] truncate">{userEmail}</span>
          </div>
          <div className="flex items-center gap-2 px-2 py-0.5 rounded bg-neutral-900 text-[10px] border border-neutral-800 font-mono">
            <span className={`w-1.5 h-1.5 rounded-full ${
              subscription?.status === 'active' ? 'bg-[#00ff41]' : 'bg-orange-500'
            }`}></span>
            {subscription?.status === 'active' ? `${subscription.plan?.toUpperCase()}` : 'FREE_TIER'}
          </div>
          <button
            onClick={() => setShowSubscriptionPlans(true)}
            className="px-3 py-1.5 text-[9px] font-bold uppercase tracking-widest text-neutral-500 hover:text-[#00ff41] transition-all border border-neutral-800 hover:border-[#00ff41]"
          >
            {subscription?.status === 'active' ? 'Manage' : 'Upgrade'}
          </button>
          <button
            onClick={handleLogout}
            className="px-3 py-1.5 text-[9px] font-bold uppercase tracking-widest text-neutral-500 hover:text-[#00ff41] transition-all border border-neutral-800 hover:border-[#00ff41]"
          >
            Logout
          </button>
          <button
            onClick={toggleTheme}
            className="px-3 py-1.5 text-[9px] font-bold uppercase tracking-widest text-neutral-500 hover:text-[#00ff41] transition-all border border-neutral-800 hover:border-[#00ff41]"
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <MediaSidebar
          isOpen={isSidebarOpen}
          assets={assets}
          onAddAsset={handleAddAsset}
          onNavigateToProjects={handleNavigateToProjects}
        />

        <main className="flex-1 relative overflow-hidden">
          {mode === AppMode.CHAT && <ChatInterface onAddAsset={handleAddAsset} />}
          {mode === AppMode.LIVE && <LiveInterface />}
          {mode === AppMode.IMAGE && <ImageGenerator onAddAsset={handleAddAsset} />}
          {mode === AppMode.GENERATE && <VideoGenerator onAddAsset={handleAddAsset} />}
        </main>
      </div>

      <footer className="h-6 bg-[#0a0a0a] border-t border-neutral-800 flex items-center justify-between px-3 text-[10px] font-mono text-neutral-600">
        <div className="flex gap-4">
          <span>FPS: 60.0</span>
          <span>MEMORY: 12.4GB / 32GB</span>
          <span className="text-[#00ff41]">STATUS: IDLE</span>
        </div>
        <div>PRO_STATION_ALPHA</div>
      </footer>

      {showPaymentModal && selectedPlan && (
        <PaymentModal
          isOpen={showPaymentModal}
          onClose={() => {
            setShowPaymentModal(false);
            setSelectedPlan(null);
          }}
          planId={selectedPlan.id}
          planName={selectedPlan.name}
          planPrice={selectedPlan.price}
          userEmail={userEmail}
        />
      )}
    </div>
  );
};

export default App;
