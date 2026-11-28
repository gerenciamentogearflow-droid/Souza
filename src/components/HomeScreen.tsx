import React from 'react';
import { Bill, Expense, Income, MarketPriorityItem, MarketTrip, UserName } from '../types';
import { filterIncomesByPrivacy } from '../utils/storage';
import { formatCurrency, formatMonthName } from '../utils/formatters';
import {
  Wallet,
  ShoppingCart,
  ArrowUpRight,
  ListTodo,
  CreditCard,
  ChevronRight,
} from 'lucide-react';

interface HomeScreenProps {
  currentUser: UserName;
  expenses: Expense[];
  bills: Bill[];
  incomes: Income[];
  marketPriorities: MarketPriorityItem[];
  marketTrips: MarketTrip[];
  selectedMonth: string;
  onNavigateToFinancial: (subTab?: 'summary' | 'incomes' | 'expenses' | 'bills') => void;
  onNavigateToMarket: (subTab?: 'calculator' | 'priorities' | 'history') => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  currentUser,
  expenses,
  bills,
  incomes,
  marketPriorities,
  marketTrips,
  selectedMonth,
  onNavigateToFinancial,
  onNavigateToMarket,
}) => {
  // Cálculos do mês
  const monthExpenses = expenses.filter((e) => e.date.startsWith(selectedMonth));
  const totalGasto = monthExpenses.reduce((acc, e) => acc + e.amount, 0);

  const pendingBills = bills.filter(
    (b) => !b.isPaid && b.dueDate.startsWith(selectedMonth)
  );
  const totalPending = pendingBills.reduce((acc, b) => acc + b.amount, 0);

  // Recebimentos com privacidade (usado quando houver receitas no mês)
  const visibleIncomes = filterIncomesByPrivacy(incomes, currentUser);
  const monthIncomes = visibleIncomes.filter((i) => i.date.startsWith(selectedMonth));
  const totalRecebido = monthIncomes.reduce((acc, i) => acc + i.amount, 0);

  // Mercado
  const pendingPriorities = marketPriorities.filter(
    (p) => p.month === selectedMonth && !p.isCompleted
  );
  const currentMonthTrips = marketTrips.filter(
    (t) => (t.month || t.date.substring(0, 7)) === selectedMonth
  );
  const totalMarketMonth = currentMonthTrips.reduce((acc, t) => acc + t.totalAmount, 0);

  return (
    <div className="space-y-6 pb-8">
      {/* Greeting Header */}
      <section className="pt-2 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Olá, {currentUser}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {formatMonthName(selectedMonth)}
            {totalRecebido > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="text-slate-300 font-mono-nums">
                  Receitas {formatCurrency(totalRecebido)}
                </span>
              </>
            )}
          </p>
        </div>
      </section>

      {/* Main Modules */}
      <section aria-label="Módulos principais" className="space-y-3">
        {/* Financeiro */}
        <button
          type="button"
          onClick={() => onNavigateToFinancial('summary')}
          className="w-full text-left p-5 rounded-2xl bg-[#111726] border border-slate-800/80 hover:border-slate-700 active:scale-[0.99] transition-all duration-150 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-slate-800/70 border border-slate-700/60 flex items-center justify-center text-slate-200 shrink-0">
                <Wallet className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-white tracking-tight">
                  Financeiro
                </h2>
                <p className="text-xs text-slate-400 truncate mt-0.5">
                  Receitas, despesas e contas do mês
                </p>
              </div>
            </div>

            <ArrowUpRight
              className="w-4 h-4 text-slate-500 group-hover:text-white transition-colors shrink-0 mt-1"
              aria-hidden="true"
            />
          </div>

          <div className="mt-4 pt-3.5 border-t border-slate-800/80 grid grid-cols-2 gap-4">
            <div>
              <span className="block text-xs text-slate-400">Despesas do mês</span>
              <span
                className={`block mt-1 text-base font-semibold font-mono-nums ${
                  totalGasto > 0 ? 'text-rose-400' : 'text-slate-200'
                }`}
              >
                {formatCurrency(totalGasto)}
              </span>
            </div>
            <div>
              <span className="block text-xs text-slate-400">Contas pendentes</span>
              <span
                className={`block mt-1 text-base font-semibold font-mono-nums ${
                  totalPending > 0 ? 'text-amber-400' : 'text-slate-200'
                }`}
              >
                {formatCurrency(totalPending)}
              </span>
            </div>
          </div>
        </button>

        {/* Mercado */}
        <button
          type="button"
          onClick={() => onNavigateToMarket('calculator')}
          className="w-full text-left p-5 rounded-2xl bg-[#111726] border border-slate-800/80 hover:border-emerald-500/40 active:scale-[0.99] transition-all duration-150 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                <ShoppingCart className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-white tracking-tight">
                  Mercado
                </h2>
                <p className="text-xs text-slate-400 truncate mt-0.5">
                  Calculadora de carrinho, prioridades e histórico
                </p>
              </div>
            </div>

            <ArrowUpRight
              className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 transition-colors shrink-0 mt-1"
              aria-hidden="true"
            />
          </div>

          <div className="mt-4 pt-3.5 border-t border-slate-800/80 grid grid-cols-2 gap-4">
            <div>
              <span className="block text-xs text-slate-400">Gasto no mês</span>
              <span
                className={`block mt-1 text-base font-semibold font-mono-nums ${
                  totalMarketMonth > 0 ? 'text-emerald-400' : 'text-slate-200'
                }`}
              >
                {formatCurrency(totalMarketMonth)}
              </span>
            </div>
            <div>
              <span className="block text-xs text-slate-400">Lista pendente</span>
              <span className="block mt-1 text-base font-semibold font-mono-nums text-slate-200 whitespace-nowrap">
                {pendingPriorities.length}{' '}
                {pendingPriorities.length === 1 ? 'item' : 'itens'}
              </span>
            </div>
          </div>
        </button>
      </section>

      {/* Quick Shortcuts */}
      <section aria-label="Atalhos" className="space-y-3">
        <h2 className="text-xs font-medium text-slate-400 px-0.5">Atalhos</h2>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onNavigateToFinancial('bills')}
            className="p-4 rounded-2xl bg-[#111726] border border-slate-800/80 hover:border-slate-700 text-left transition-colors duration-150 active:scale-[0.99] cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
          >
            <div className="flex items-center justify-between mb-3">
              <CreditCard className="w-4 h-4 text-slate-300" aria-hidden="true" />
              <ChevronRight
                className="w-4 h-4 text-slate-500 group-hover:text-slate-300 transition-colors"
                aria-hidden="true"
              />
            </div>
            <div className="text-sm font-semibold text-white">Contas a pagar</div>
            <div className="text-xs text-slate-400 mt-0.5 font-mono-nums">
              {pendingBills.length}{' '}
              {pendingBills.length === 1 ? 'pendente' : 'pendentes'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateToMarket('priorities')}
            className="p-4 rounded-2xl bg-[#111726] border border-slate-800/80 hover:border-slate-700 text-left transition-colors duration-150 active:scale-[0.99] cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
          >
            <div className="flex items-center justify-between mb-3">
              <ListTodo className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <ChevronRight
                className="w-4 h-4 text-slate-500 group-hover:text-slate-300 transition-colors"
                aria-hidden="true"
              />
            </div>
            <div className="text-sm font-semibold text-white">Prioridades</div>
            <div className="text-xs text-slate-400 mt-0.5 font-mono-nums">
              {pendingPriorities.length}{' '}
              {pendingPriorities.length === 1 ? 'item na lista' : 'itens na lista'}
            </div>
          </button>
        </div>
      </section>
    </div>
  );
};
