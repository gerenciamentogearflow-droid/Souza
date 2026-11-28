import React from 'react';
import { Bill, Expense, Income, UserName } from '../../types';
import {
  filterIncomesByPrivacy,
  filterExpensesByPrivacy,
  filterBillsByPrivacy,
} from '../../utils/storage';
import { formatCurrency, formatDateBR, getNextMonthStr } from '../../utils/formatters';
import { CreditCard } from 'lucide-react';

interface SummaryDashboardProps {
  currentUser: UserName;
  expenses: Expense[];
  bills: Bill[];
  incomes: Income[];
  selectedMonth: string;
}

export const SummaryDashboard: React.FC<SummaryDashboardProps> = ({
  currentUser,
  expenses,
  bills,
  incomes,
  selectedMonth,
}) => {
  const visibleExpenses = filterExpensesByPrivacy(expenses, currentUser);
  const visibleBills = filterBillsByPrivacy(bills, currentUser);

  const monthExpenses = visibleExpenses.filter((e) => e.date.startsWith(selectedMonth));
  const totalGasto = monthExpenses.reduce((acc, e) => acc + e.amount, 0);

  const totalMafran = monthExpenses
    .filter((e) => e.userId === 'Mafran')
    .reduce((acc, e) => acc + e.amount, 0);

  const totalNaiely = monthExpenses
    .filter((e) => e.userId === 'Naiely')
    .reduce((acc, e) => acc + e.amount, 0);

  const totalFamilia = monthExpenses
    .filter((e) => e.category === 'Família')
    .reduce((acc, e) => acc + e.amount, 0);

  const totalIndividual = monthExpenses
    .filter((e) => e.category === 'Individual')
    .reduce((acc, e) => acc + e.amount, 0);

  const monthBills = visibleBills.filter((b) => b.dueDate.startsWith(selectedMonth));
  const totalPago = monthBills
    .filter((b) => b.isPaid)
    .reduce((acc, b) => acc + b.amount, 0);
  const totalPendente = monthBills
    .filter((b) => !b.isPaid)
    .reduce((acc, b) => acc + b.amount, 0);

  const visibleIncomes = filterIncomesByPrivacy(incomes, currentUser);
  const monthIncomes = visibleIncomes.filter((i) => i.date.startsWith(selectedMonth));
  const totalRecebido = monthIncomes.reduce((acc, i) => acc + i.amount, 0);

  const totalCreditoProximoMes = monthExpenses
    .filter((e) => e.paymentMethod === 'Crédito')
    .reduce((acc, e) => acc + e.amount, 0);

  const pctMafran = totalGasto > 0 ? (totalMafran / totalGasto) * 100 : 50;

  return (
    <div className="space-y-4">
      {/* Resumo Financeiro Principal */}
      <section className="p-5 rounded-2xl bg-[#111726] border border-slate-800/80 space-y-4">
        <div>
          <span className="text-xs text-slate-400">Total gasto no mês</span>
          <div className="text-3xl font-bold text-white font-mono-nums mt-1">
            {formatCurrency(totalGasto)}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-800/80">
          <div>
            <span className="text-xs text-slate-400 block">Receitas</span>
            <span className="text-sm font-semibold font-mono-nums text-emerald-400 mt-0.5 block">
              {formatCurrency(totalRecebido)}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Saldo</span>
            <span
              className={`text-sm font-semibold font-mono-nums mt-0.5 block ${
                totalRecebido - totalGasto >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {formatCurrency(totalRecebido - totalGasto)}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Contas pagas</span>
            <span className="text-sm font-semibold font-mono-nums text-slate-200 mt-0.5 block">
              {formatCurrency(totalPago)}
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-400 block">Contas a pagar</span>
            <span className="text-sm font-semibold font-mono-nums text-amber-400 mt-0.5 block">
              {formatCurrency(totalPendente)}
            </span>
          </div>
        </div>
      </section>

      {/* Divisão por Pessoa e por Destino */}
      <section className="p-5 rounded-2xl bg-[#111726] border border-slate-800/80 space-y-5">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">Por pessoa</span>
            <span className="text-slate-500 font-mono-nums">
              {monthExpenses.length} {monthExpenses.length === 1 ? 'despesa' : 'despesas'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="text-xs text-slate-400">Mafran ({pctMafran.toFixed(0)}%)</span>
              <div className="text-base font-bold text-white font-mono-nums">
                {formatCurrency(totalMafran)}
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-400">Naiely ({(100 - pctMafran).toFixed(0)}%)</span>
              <div className="text-base font-bold text-white font-mono-nums">
                {formatCurrency(totalNaiely)}
              </div>
            </div>
          </div>

          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden flex">
            <div className="h-full bg-emerald-500" style={{ width: `${pctMafran}%` }} />
            <div className="h-full bg-slate-400" style={{ width: `${100 - pctMafran}%` }} />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-800/80 grid grid-cols-2 gap-4">
          <div>
            <span className="text-xs text-slate-400 block">Família</span>
            <span className="text-base font-bold text-white font-mono-nums mt-0.5 block">
              {formatCurrency(totalFamilia)}
            </span>
          </div>
          <div className="border-l border-slate-800/80 pl-4">
            <span className="text-xs text-slate-400 block">Pessoal</span>
            <span className="text-base font-bold text-white font-mono-nums mt-0.5 block">
              {formatCurrency(totalIndividual)}
            </span>
          </div>
        </div>
      </section>

      {/* Fatura de Cartão do Próximo Mês */}
      {totalCreditoProximoMes > 0 && (
        <section className="p-4 rounded-2xl bg-[#111726] border border-slate-800/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <CreditCard className="w-5 h-5 text-slate-300 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">
                Fatura do próximo mês ({getNextMonthStr(selectedMonth)})
              </p>
              <p className="text-xs text-slate-400 truncate">
                Compras no crédito deste período
              </p>
            </div>
          </div>
          <span className="text-base font-bold text-white font-mono-nums shrink-0">
            {formatCurrency(totalCreditoProximoMes)}
          </span>
        </section>
      )}

      {/* Lista de Despesas do Mês */}
      <section className="rounded-2xl bg-[#111726] border border-slate-800/80 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800/70 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">
            Lançamentos do mês ({monthExpenses.length})
          </h3>
          <span className="text-xs text-slate-400 font-mono-nums">
            {formatCurrency(totalGasto)}
          </span>
        </div>

        {monthExpenses.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-8">
            Nenhuma despesa lançada neste mês.
          </p>
        ) : (
          <div className="divide-y divide-slate-800/70 max-h-80 overflow-y-auto">
            {monthExpenses.map((exp) => (
              <div
                key={exp.id}
                className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white truncate">{exp.description}</p>
                  <p className="text-xs text-slate-400 mt-0.5 truncate">
                    {formatDateBR(exp.date)} · {exp.userId} ·{' '}
                    {exp.category === 'Individual' ? 'Pessoal' : 'Família'} · {exp.paymentMethod}
                  </p>
                </div>
                <span className="text-sm font-semibold text-rose-400 font-mono-nums shrink-0">
                  -{formatCurrency(exp.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
