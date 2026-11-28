import React, { useState } from 'react';
import { Smartphone, X, Copy, Check, ExternalLink } from 'lucide-react';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
  isEmbedded?: boolean;
  isIOS?: boolean;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({
  isOpen,
  onClose,
  isEmbedded = false,
  isIOS = false,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);

  if (!isOpen) return null;

  const handleCopyAppUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-[#111726] border border-slate-800 rounded-2xl max-w-sm w-full p-6 shadow-2xl relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar instruções"
          className="absolute top-3 right-3 min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center mb-4">
          <Smartphone className="w-5 h-5" />
        </div>

        <h2 id="install-modal-title" className="text-base font-semibold text-white mb-1.5">
          Instalar Souza Gestão
        </h2>
        <p className="text-slate-400 text-xs leading-relaxed mb-4">
          Adicione o aplicativo à tela inicial do celular para abrir em tela cheia, com acesso rápido e sincronizado na nuvem.
        </p>

        {isEmbedded && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 space-y-2.5">
            <p className="text-[11px] text-emerald-200 leading-relaxed flex items-start gap-2">
              <ExternalLink className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Para instalar como aplicativo próprio no celular, abra o link direto no Chrome ou Safari:
              </span>
            </p>
            <button
              type="button"
              onClick={handleCopyAppUrl}
              className="w-full h-9 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Link copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar link do aplicativo</span>
                </>
              )}
            </button>
          </div>
        )}

        <div className="space-y-4 text-xs text-slate-300 mb-6 border-t border-slate-800/80 pt-4">
          {!isIOS && (
            <div>
              <div className="font-medium text-white mb-1">Android (Chrome)</div>
              <p className="text-slate-400 leading-relaxed">
                1. Toque no menu <span className="text-slate-200 font-medium">⋮</span> no canto superior direito.
                <br />
                2. Selecione <span className="text-slate-200 font-medium">Instalar aplicativo</span> ou{' '}
                <span className="text-slate-200 font-medium">Adicionar à tela inicial</span>.
              </p>
            </div>
          )}

          <div className={!isIOS ? 'border-t border-slate-800/80 pt-4' : ''}>
            <div className="font-medium text-white mb-1">iPhone / iPad (Safari)</div>
            <p className="text-slate-400 leading-relaxed">
              1. Toque em <span className="text-slate-200 font-medium">Compartilhar</span> na barra inferior.
              <br />
              2. Role e escolha <span className="text-slate-200 font-medium">Adicionar à Tela de Início</span>.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-medium text-sm transition-colors cursor-pointer"
        >
          Entendido
        </button>
      </div>
    </div>
  );
};
