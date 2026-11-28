import React, { useState } from 'react';
import { UserName } from '../types';
import { FIXED_USERS } from '../utils/storage';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { PWAInstallModal } from './PWAInstallModal';
import {
  LogOut,
  Trash2,
  UserCheck,
  ChevronDown,
  Loader2,
  UploadCloud,
  RotateCcw,
  CloudOff,
  Download,
} from 'lucide-react';

interface TopBarProps {
  currentUser: UserName;
  onSwitchUser: (newUser: UserName) => void;
  onLogout: () => void;
  onResetData: () => void;
  isCloudConnected?: boolean;
  onForceSyncToCloud?: () => Promise<void>;
  onOpenCacheRecovery?: () => void;
  isSyncing?: boolean;
  syncFeedback?: string | null;
}

export const TopBar: React.FC<TopBarProps> = ({
  currentUser,
  onSwitchUser,
  onLogout,
  onResetData,
  isCloudConnected = true,
  onForceSyncToCloud,
  onOpenCacheRecovery,
  isSyncing = false,
  syncFeedback,
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const { isInstallable, isInstalled, isIOS, isEmbedded, install } = usePWAInstall();
  const otherUser: UserName = currentUser === 'Mafran' ? 'Naiely' : 'Mafran';
  const userProfile = FIXED_USERS[currentUser];

  const closeMenu = () => {
    setShowMenu(false);
    setConfirmingReset(false);
  };

  const handleInstallClick = async () => {
    closeMenu();
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowInstallModal(true);
      }
    } else {
      setShowInstallModal(true);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0a0d14]/90 backdrop-blur-md border-b border-slate-800/70">
      <div className="max-w-xl md:max-w-3xl mx-auto h-14 px-4 flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#111726] border border-slate-800 flex items-center justify-center font-bold text-emerald-400 text-sm shrink-0">
            S
          </div>
          <span className="text-[15px] font-bold tracking-tight text-white whitespace-nowrap">
            Souza <span className="text-emerald-400 font-normal">·</span> Gestão
          </span>
        </div>

        {/* Account Menu Trigger */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setShowMenu((prev) => !prev);
              setConfirmingReset(false);
            }}
            aria-expanded={showMenu}
            aria-haspopup="menu"
            className="min-h-[40px] pl-1.5 pr-2.5 py-1 rounded-xl bg-[#111726] border border-slate-800/90 hover:border-slate-700 flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
          >
            <span className="w-6 h-6 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center text-xs font-semibold">
              {currentUser[0]}
            </span>
            <span className="text-xs font-medium text-slate-200">{currentUser}</span>
            {isSyncing && (
              <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin" aria-label="Sincronizando" />
            )}
            {!isSyncing && !isCloudConnected && (
              <CloudOff className="w-3.5 h-3.5 text-amber-400" aria-label="Modo offline" />
            )}
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
                showMenu ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {/* Dropdown Menu */}
          {showMenu && (
            <>
              <div className="fixed inset-0 z-40" onClick={closeMenu} />
              <div
                role="menu"
                className="absolute right-0 mt-2 w-72 bg-[#111726] border border-slate-800 rounded-2xl shadow-2xl shadow-black/60 p-2 z-50"
              >
                {/* User Identity */}
                <div className="px-3 py-2.5 border-b border-slate-800/80 mb-1.5">
                  <div className="text-sm font-semibold text-white">
                    {userProfile.displayName}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
                    <span>{userProfile.role}</span>
                    <span aria-hidden="true">·</span>
                    <span className={isCloudConnected ? 'text-emerald-400/90' : 'text-amber-400'}>
                      {isCloudConnected ? 'Nuvem ativa' : 'Offline'}
                    </span>
                  </div>
                </div>

                {/* Primary Actions */}
                <div className="space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSwitchUser(otherUser);
                      closeMenu();
                    }}
                    className="w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-800/60 text-slate-200 text-xs font-medium transition-colors cursor-pointer text-left"
                  >
                    <UserCheck className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Alternar para {otherUser}</span>
                  </button>

                  {onForceSyncToCloud && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={onForceSyncToCloud}
                      disabled={isSyncing}
                      className="w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-800/60 text-slate-200 text-xs font-medium transition-colors cursor-pointer text-left disabled:opacity-50"
                    >
                      {isSyncing ? (
                        <Loader2 className="w-4 h-4 text-emerald-400 animate-spin shrink-0" />
                      ) : (
                        <UploadCloud className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar dados na nuvem'}</span>
                    </button>
                  )}

                  {onOpenCacheRecovery && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        closeMenu();
                        onOpenCacheRecovery();
                      }}
                      className="w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-800/60 text-slate-200 text-xs font-medium transition-colors cursor-pointer text-left"
                    >
                      <RotateCcw className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>Recuperar cache local</span>
                    </button>
                  )}

                  {!isInstalled && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleInstallClick}
                      className="w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-800/60 text-emerald-300 text-xs font-medium transition-colors cursor-pointer text-left"
                    >
                      <Download className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Instalar aplicativo</span>
                    </button>
                  )}
                </div>

                {syncFeedback && (
                  <div className="mx-1 mt-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-300 font-medium">
                    {syncFeedback}
                  </div>
                )}

                <div className="border-t border-slate-800/80 my-1.5" />

                {/* Destructive & Session Actions */}
                <div className="space-y-0.5">
                  {!confirmingReset ? (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => setConfirmingReset(true)}
                      className="w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-rose-500/10 text-slate-400 hover:text-rose-300 text-xs font-medium transition-colors cursor-pointer text-left"
                    >
                      <Trash2 className="w-4 h-4 shrink-0" />
                      <span>Zerar todos os dados</span>
                    </button>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 space-y-2">
                      <p className="text-[11px] text-rose-200 leading-relaxed">
                        Apagar todas as contas, receitas e registros do app e da nuvem?
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmingReset(false)}
                          className="flex-1 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onResetData();
                            closeMenu();
                          }}
                          className="flex-1 h-8 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Confirmar
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      closeMenu();
                      onLogout();
                    }}
                    className="w-full min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-800/60 text-rose-400 text-xs font-medium transition-colors cursor-pointer text-left"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>Sair</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      <PWAInstallModal
        isOpen={showInstallModal}
        onClose={() => setShowInstallModal(false)}
        isEmbedded={isEmbedded}
        isIOS={isIOS}
      />
    </header>
  );
};
