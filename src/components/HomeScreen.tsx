import React from 'react';
import { Bill, Expense, Income, MarketPriorityItem, MarketTrip, UserName } from '../types';
import {
  filterIncomesByPrivacy,
  filterExpensesByPrivacy,
  filterBillsByPrivacy,
} from '../utils/storage';
import { formatCurrency, formatDateBR, getBillDueStatus } from '../utils/formatters';
import { MonthBar } from './MonthBar';
import { FinancialSubTab } from './financial/FinancialModule';
import { MarketSubTab } from './market/MarketModule';
import {
  Plus,
  ShoppingCart,
  ChevronRight,
  CreditCard,
  TrendingUp,
  Receipt,
  CheckCircle2,
} from 'lucide-react';

interface HomeScreenProps {
  currentUser: UserName;
  expenses: Expense[];
  bills: Bill[];
  incomes: Income[];
  marketPriorities: MarketPriorityItem[];
  marketTrips: MarketTrip[];
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  onNavigateToFinancial: (subTab?: FinancialSubTab, openAdd?: boolean) => void;
  onNavigateToBills: (openAdd?: boolean) => void;
  onNavigateToMarket: (subTab?: MarketSubTab) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  currentUser,
  expenses,
  bills,
  incomes,
  marketPriorities,
  marketTrips,
  selectedMonth,
  onSelectMonth,
  onNavigateToFinancial,
  onNavigateToBills,
  onNavigateToMarket,
}) => {
  // Aplica privacidade: itens Pessoais só aparecem para o dono; Família aparece para os dois
  const visibleExpenses = filterExpensesByPrivacy(expenses, currentUser);
  const visibleBills = filterBillsByPrivacy(bills, currentUser);

  // Cálculos do mês selecionado
  const monthExpenses = visibleExpenses.filter((e) => e.date.startsWith(selectedMonth));
  const totalGasto = monthExpenses.reduce((acc, e) => acc + e.amount, 0);

  const pendingBills = visibleBills
    .filter((b) => !b.isPaid && b.dueDate.startsWith(selectedMonth))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const totalPending = pendingBills.reduce((acc, b) => acc + b.amount, 0);

  const visibleIncomes = filterIncomesByPrivacy(incomes, currentUser);
  const monthIncomes = visibleIncomes.filter((i) => i.date.startsWith(selectedMonth));
  const totalRecebido = monthIncomes.reduce((acc, i) => acc + i.amount, 0);
  const saldoMes = totalRecebido - totalGasto;

  const pendingPriorities = marketPriorities.filter(
    (p) => p.month === selectedMonth && !p.isCompleted
  );
  const currentMonthTrips = marketTrips.filter(
    (t) => (t.month || t.date.substring(0, 7)) === selectedMonth
  );
  const totalMarketMonth = currentMonthTrips.reduce((acc, t) => acc + t.totalAmount, 0);

  return (
    <div className="space-y-6">
      {/* Cabeçalho + Seletor de Mês Unificado */}
      <MonthBar
        title={`Olá, ${currentUser}`}
        subtitle="Resumo do mês da família"
        selectedMonth={selectedMonth}
        onSelectMonth={onSelectMonth}
      />

      {/* Bloco Principal: Visão Geral do Mês */}
      <section className="rounded-2xl bg-[#111726] border border-slate-800/80 p-5 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-xs font-medium text-slate-400">
              {totalRecebido > 0 ? 'Saldo do mês' : 'Total gasto no mês'}
            </span>
            <div
              className={`text-3xl font-bold font-mono-nums tracking-tight mt-1 ${
                totalRecebido > 0
                  ? saldoMes >= 0
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                  : 'text-white'
              }`}
            >
              {formatCurrency(totalRecebido > 0 ? saldoMes : totalGasto)}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateToFinancial('summary')}
            className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800/70 flex items-center gap-1 transition-colors cursor-pointer shrink-0"
          >
            <span>Detalhes</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* 3 números essenciais em linha, sem caixas aninhadas */}
        <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-800/80">
          <button
            type="button"
            onClick={() => onNavigateToFinancial('incomes')}
            className="text-left group cursor-pointer"
          >
            <span className="block text-xs text-slate-400 group-hover:text-slate-300 transition-colors">
              Receitas
            </span>
            <span className="block mt-1 text-sm sm:text-base font-semibold font-mono-nums text-emerald-400 truncate">
              {formatCurrency(totalRecebido)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateToFinancial('expenses')}
            className="text-left group cursor-pointer border-l border-slate-800/80 pl-3"
          >
            <span className="block text-xs text-slate-400 group-hover:text-slate-300 transition-colors">
              Gastos
            </span>
            <span className="block mt-1 text-sm sm:text-base font-semibold font-mono-nums text-rose-400 truncate">
              {formatCurrency(totalGasto)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateToBills()}
            className="text-left group cursor-pointer border-l border-slate-800/80 pl-3"
          >
            <span className="block text-xs text-slate-400 group-hover:text-slate-300 transition-colors">
              A pagar
            </span>
            <span className="block mt-1 text-sm sm:text-base font-semibold font-mono-nums text-amber-400 truncate">
              {formatCurrency(totalPending)}
            </span>
          </button>
        </div>
      </section>

      {/* Ações Rápidas em 1 toque */}
      <section aria-label="Ações rápidas" className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => onNavigateToBills(true)}
          className="min-h-[48px] px-3 py-3 rounded-2xl bg-[#111726] border border-slate-800/80 hover:border-slate-700 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98]"
        >
          <CreditCard className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="whitespace-nowrap">Nova conta</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToFinancial('expenses', true)}
          className="min-h-[48px] px-3 py-3 rounded-2xl bg-[#111726] border border-slate-800/80 hover:border-slate-700 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98]"
        >
          <Receipt className="w-4 h-4 text-rose-400 shrink-0" />
          <span className="whitespace-nowrap">Novo gasto</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToFinancial('incomes', true)}
          className="min-h-[48px] px-3 py-3 rounded-2xl bg-[#111726] border border-slate-800/80 hover:border-slate-700 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98]"
        >
          <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="whitespace-nowrap">Nova renda</span>
        </button>
      </section>

      {/* Próximas Contas do Mês */}
      <section className="rounded-2xl bg-[#111726] border border-slate-800/80 overflow-hidden">
        <div className="px-5 py-3.5 flex items-center justify-between border-b border-slate-800/70">
          <h2 className="text-sm font-semibold text-white">Contas a pagar no mês</h2>
          <button
            type="button"
            onClick={() => onNavigateToBills()}
            className="text-xs font-medium text-emerald-400 hover:text-emerald-300 flex items-center gap-0.5 cursor-pointer"
          >
            <span>Ver todas</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {pendingBills.length === 0 ? (
          <div className="px-5 py-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <p className="text-sm font-medium text-slate-200">Tudo em dia neste mês</p>
                <p className="text-xs text-slate-500 mt-0.5">Nenhuma conta pendente.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateToBills(true)}
              className="min-h-[40px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Conta</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {pendingBills.slice(0, 3).map((bill) => {
              const due = getBillDueStatus(bill.dueDate, bill.isPaid);
              return (
                <button
                  key={bill.id}
                  type="button"
                  onClick={() => onNavigateToBills()}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-800/40 transition-colors text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{bill.name}</p>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">
                      {formatDateBR(bill.dueDate)} · {due.label} ·{' '}
                      {bill.category === 'Individual'
                        ? `Pessoal${bill.userId ? ` (${bill.userId})` : ''}`
                        : 'Família'}
                    </p>
                  </div>
                  <span className="text-sm font-bold font-mono-nums text-amber-400 shrink-0">
                    {formatCurrency(bill.amount)}
                  </span>
                </button>
              );
            })}
            {pendingBills.length > 3 && (
              <button
                type="button"
                onClick={() => onNavigateToBills()}
                className="w-full py-3 text-center text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-800/40 transition-colors cursor-pointer"
              >
                + {pendingBills.length - 3} outra(s) conta(s) pendente(s)
              </button>
            )}
          </div>
        )}
      </section>

      {/* Resumo Compacto do Mercado */}
      <section className="rounded-2xl bg-[#111726] border border-slate-800/80 divide-y divide-slate-800/70 overflow-hidden">
        <button
          type="button"
          onClick={() => onNavigateToMarket('calculator')}
          className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-800/40 transition-colors text-left cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white">Mercado</h2>
              <p className="text-xs text-slate-400 mt-0.5 truncate">
                Gasto no mês: <span className="text-slate-200 font-mono-nums">{formatCurrency(totalMarketMonth)}</span>
                {' · '}
                {pendingPriorities.length} {pendingPriorities.length === 1 ? 'item na lista' : 'itens na lista'}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
        </button>
      </section>
    </div>
  );
};
