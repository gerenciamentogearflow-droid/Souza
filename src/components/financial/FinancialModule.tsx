import React from 'react';
import { Bill, Expense, Income, UserName } from '../../types';
import { MonthBar } from '../MonthBar';
import { SummaryDashboard } from './SummaryDashboard';
import { IncomeManager } from './IncomeManager';
import { ExpenseManager } from './ExpenseManager';
import { FutureProjections } from './FutureProjections';

export type FinancialSubTab = 'summary' | 'expenses' | 'incomes' | 'projection';

interface FinancialModuleProps {
  currentUser: UserName;
  expenses: Expense[];
  bills: Bill[];
  incomes: Income[];
  onUpdateExpenses: (newExpenses: Expense[]) => void;
  onUpdateBills: (newBills: Bill[]) => void;
  onUpdateIncomes: (newIncomes: Income[]) => void;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  activeSubTab: FinancialSubTab;
  onChangeSubTab: (tab: FinancialSubTab) => void;
  openAddSignal?: number;
}

const SUB_TABS: { id: FinancialSubTab; label: string }[] = [
  { id: 'summary', label: 'Resumo' },
  { id: 'expenses', label: 'Gastos' },
  { id: 'incomes', label: 'Renda' },
  { id: 'projection', label: 'Futuro' },
];

export const FinancialModule: React.FC<FinancialModuleProps> = ({
  currentUser,
  expenses,
  bills,
  incomes,
  onUpdateExpenses,
  onUpdateBills,
  onUpdateIncomes,
  selectedMonth,
  onSelectMonth,
  activeSubTab,
  onChangeSubTab,
  openAddSignal = 0,
}) => {
  return (
    <div className="space-y-5">
      {/* Cabeçalho Unificado com Seletor de Mês */}
      <MonthBar
        title="Financeiro"
        selectedMonth={selectedMonth}
        onSelectMonth={onSelectMonth}
      />

      {/* Controle Segmentado Limpo (4 abas sem sobreposição com Pagar) */}
      <div className="grid grid-cols-4 gap-1 p-1 bg-[#111726] rounded-xl border border-slate-800/80">
        {SUB_TABS.map((tab) => {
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

      {/* Conteúdo da Aba Ativa */}
      {activeSubTab === 'summary' && (
        <SummaryDashboard
          currentUser={currentUser}
          expenses={expenses}
          bills={bills}
          incomes={incomes}
          selectedMonth={selectedMonth}
        />
      )}

      {activeSubTab === 'expenses' && (
        <ExpenseManager
          currentUser={currentUser}
          expenses={expenses}
          bills={bills}
          incomes={incomes}
          onUpdateExpenses={onUpdateExpenses}
          onUpdateBills={onUpdateBills}
          selectedMonth={selectedMonth}
          onSelectMonth={onSelectMonth}
          openAddSignal={activeSubTab === 'expenses' ? openAddSignal : 0}
        />
      )}

      {activeSubTab === 'incomes' && (
        <IncomeManager
          currentUser={currentUser}
          incomes={incomes}
          onUpdateIncomes={onUpdateIncomes}
          selectedMonth={selectedMonth}
          onSelectMonth={onSelectMonth}
          openAddSignal={activeSubTab === 'incomes' ? openAddSignal : 0}
        />
      )}

      {activeSubTab === 'projection' && (
        <FutureProjections
          currentUser={currentUser}
          expenses={expenses}
          bills={bills}
          selectedMonth={selectedMonth}
        />
      )}
    </div>
  );
};
