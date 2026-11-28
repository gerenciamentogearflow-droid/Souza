import React from 'react';
import { Home, Wallet, CreditCard, ShoppingCart } from 'lucide-react';

export type MainNavTab = 'home' | 'financial' | 'bills' | 'market';

interface BottomNavProps {
  activeTab: MainNavTab;
  onChangeTab: (tab: MainNavTab) => void;
  pendingBillsCount: number;
}

const NAV_ITEMS: {
  id: MainNavTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Início', icon: Home },
  { id: 'bills', label: 'Pagar', icon: CreditCard },
  { id: 'financial', label: 'Financeiro', icon: Wallet },
  { id: 'market', label: 'Mercado', icon: ShoppingCart },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onChangeTab,
  pendingBillsCount,
}) => {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed bottom-0 left-0 right-0 z-40 bg-[#0a0d14]/92 backdrop-blur-md border-t border-slate-800/70"
    >
      <div className="max-w-xl md:max-w-3xl mx-auto grid grid-cols-4 items-center h-16 px-2">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors duration-150 cursor-pointer relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 ${
                isActive
                  ? 'text-emerald-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {id === 'bills' && pendingBillsCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold font-mono-nums flex items-center justify-center leading-none">
                    {pendingBillsCount > 9 ? '9+' : pendingBillsCount}
                  </span>
                )}
              </div>
              <span
                className={`text-[11px] leading-none whitespace-nowrap ${
                  isActive ? 'font-semibold' : 'font-medium'
                }`}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
