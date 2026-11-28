import React, { useState } from 'react';
import { authenticateUser } from '../utils/storage';
import { UserName } from '../types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { PWAInstallModal } from './PWAInstallModal';
import { Lock, Eye, EyeOff, ArrowRight, Download, AlertCircle } from 'lucide-react';

interface LoginScreenProps {
  onLoginSuccess: (user: UserName) => void;
  isCloudConnected?: boolean;
}

const PROFILES: { id: 'Mafran' | 'Naiely'; initial: string }[] = [
  { id: 'Mafran', initial: 'M' },
  { id: 'Naiely', initial: 'N' },
];

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLoginSuccess,
  isCloudConnected = true,
}) => {
  const [selectedUser, setSelectedUser] = useState<'Mafran' | 'Naiely'>('Mafran');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showInstallModal, setShowInstallModal] = useState(false);

  const { isInstallable, isInstalled, isIOS, isEmbedded, install } = usePWAInstall();

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowInstallModal(true);
      }
    } else {
      setShowInstallModal(true);
    }
  };

  const handleSelectUser = (user: 'Mafran' | 'Naiely') => {
    setSelectedUser(user);
    setPassword('');
    setErrorMsg('');
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!password.trim()) {
      setErrorMsg('Informe sua senha para continuar.');
      return;
    }

    const authenticated = authenticateUser(selectedUser, password);
    if (authenticated) {
      onLoginSuccess(authenticated);
    } else {
      setErrorMsg('Senha incorreta. Tente novamente.');
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#0a0d14] bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.06),_transparent_55%)] flex flex-col justify-between px-5 py-10 sm:py-14">
      <div className="flex-1 flex flex-col items-center justify-center w-full max-w-[400px] mx-auto">
        {/* Brand Header */}
        <header className="w-full text-center mb-8">
          <div className="w-11 h-11 rounded-2xl bg-[#111726] border border-slate-800/90 flex items-center justify-center mx-auto mb-4 text-emerald-400 font-bold text-lg tracking-tight">
            S
          </div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-white [text-wrap:balance]">
            Souza <span className="text-emerald-400 font-normal">·</span> Gestão
          </h1>
          <p className="text-sm text-slate-400 mt-1.5">
            Controle financeiro e compras familiares
          </p>
        </header>

        {/* Auth Card */}
        <main className="w-full bg-[#111726] border border-slate-800/80 rounded-2xl p-6 sm:p-7">
          <form onSubmit={handleLogin} noValidate className="space-y-5">
            {/* Profile Switcher */}
            <div>
              <span className="block text-xs font-medium text-slate-400 mb-2">
                Usuário
              </span>
              <div
                role="tablist"
                aria-label="Selecionar usuário"
                className="grid grid-cols-2 gap-1.5 p-1 bg-[#0a0d14] rounded-xl border border-slate-800/80"
              >
                {PROFILES.map((profile) => {
                  const isActive = selectedUser === profile.id;
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => handleSelectUser(profile.id)}
                      className={`min-h-[44px] flex items-center justify-center gap-2.5 rounded-lg text-sm font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/70 ${
                        isActive
                          ? 'bg-[#1a2235] text-white border border-slate-700/70 shadow-sm'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${
                          isActive
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-slate-800/80 text-slate-400'
                        }`}
                      >
                        {profile.initial}
                      </span>
                      <span>{profile.id}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Password Input */}
            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-medium text-slate-400 mb-2"
              >
                Senha
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" aria-hidden="true" />
                </div>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder={`Digite a senha de ${selectedUser}`}
                  autoComplete="current-password"
                  className="w-full h-12 bg-[#0a0d14] border border-slate-800 rounded-xl pl-10 pr-12 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/70 focus:ring-2 focus:ring-emerald-500/15 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute inset-y-0 right-0 min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:text-emerald-400"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Error State */}
            {errorMsg && (
              <div
                role="alert"
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs font-medium"
              >
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Primary CTA */}
            <button
              type="submit"
              className="w-full h-12 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors duration-150 active:scale-[0.99] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#111726]"
            >
              <span>Entrar</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </main>

        {/* Install App Action (visible unless already running as installed standalone PWA) */}
        {!isInstalled && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="mt-4 w-full min-h-[46px] px-4 rounded-xl bg-[#111726] hover:bg-[#161f33] border border-slate-800/90 hover:border-emerald-500/40 text-slate-200 hover:text-white text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-colors duration-150 active:scale-[0.99] cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
          >
            <Download className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>Instalar aplicativo</span>
          </button>
        )}
      </div>

      {/* Quiet Footer */}
      <footer className="text-center pt-6">
        <p className="text-xs text-slate-500">
          <span>Souza Gestão</span>
          <span aria-hidden="true"> · </span>
          <span>Uso familiar</span>
          {!isCloudConnected && (
            <>
              <span aria-hidden="true"> · </span>
              <span className="text-amber-400/90">Modo offline</span>
            </>
          )}
        </p>
      </footer>

      {/* Install App Instruction Modal */}
      <PWAInstallModal
        isOpen={showInstallModal}
        onClose={() => setShowInstallModal(false)}
        isEmbedded={isEmbedded}
        isIOS={isIOS}
      />
    </div>
  );
};
