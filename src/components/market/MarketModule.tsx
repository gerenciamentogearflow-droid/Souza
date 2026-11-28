import React from 'react';
import { Expense, MarketPriorityItem, MarketTrip, UserName } from '../../types';
import { MonthBar } from '../MonthBar';
import { MarketPriorities } from './MarketPriorities';
import { MarketCalculator } from './MarketCalculator';
import { MarketHistory } from './MarketHistory';

export type MarketSubTab = 'calculator' | 'priorities' | 'history';

interface MarketModuleProps {
  currentUser: UserName;
  marketPriorities: MarketPriorityItem[];
  marketTrips: MarketTrip[];
  expenses: Expense[];
  onUpdatePriorities: (newPriorities: MarketPriorityItem[]) => void;
  onUpdateTrips: (newTrips: MarketTrip[]) => void;
  onUpdateExpenses: (newExpenses: Expense[]) => void;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  activeSubTab: MarketSubTab;
  onChangeSubTab: (tab: MarketSubTab) => void;
}

export const MarketModule: React.FC<MarketModuleProps> = ({
  currentUser,
  marketPriorities,
  marketTrips,
  expenses,
  onUpdatePriorities,
  onUpdateTrips,
  onUpdateExpenses,
  selectedMonth,
  onSelectMonth,
  activeSubTab,
  onChangeSubTab,
}) => {
  const pendingPrioritiesCount = marketPriorities.filter(
    (p) => p.month === selectedMonth && !p.isCompleted
  ).length;

  const tabs: { id: MarketSubTab; label: string }[] = [
    { id: 'calculator', label: 'Carrinho' },
    {
      id: 'priorities',
      label: pendingPrioritiesCount > 0 ? `Lista (${pendingPrioritiesCount})` : 'Lista',
    },
    { id: 'history', label: 'Histórico' },
  ];

  return (
    <div className="space-y-5">
      <MonthBar
        title="Mercado"
        selectedMonth={selectedMonth}
        onSelectMonth={onSelectMonth}
      />

      {/* Controle Segmentado Limpo */}
      <div className="grid grid-cols-3 gap-1 p-1 bg-[#111726] rounded-xl border border-slate-800/80">
        {tabs.map((tab) => {
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeSubTab(tab.id)}
              className={`min-h-[40px] px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeSubTab === 'calculator' && (
        <MarketCalculator
          currentUser={currentUser}
          marketTrips={marketTrips}
          expenses={expenses}
          onUpdateTrips={onUpdateTrips}
          onUpdateExpenses={onUpdateExpenses}
          selectedMonth={selectedMonth}
        />
      )}

      {activeSubTab === 'priorities' && (
        <MarketPriorities
          currentUser={currentUser}
          priorities={marketPriorities}
          onUpdatePriorities={onUpdatePriorities}
          selectedMonth={selectedMonth}
        />
      )}

      {activeSubTab === 'history' && (
        <MarketHistory
          currentUser={currentUser}
          marketTrips={marketTrips}
          onUpdateTrips={onUpdateTrips}
          selectedMonth={selectedMonth}
        />
      )}
    </div>
  );
};
