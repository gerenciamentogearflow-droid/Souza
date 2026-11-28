import React from 'react';
import { Bill, Expense, UserName } from '../../types';
import { filterBillsByPrivacy, filterExpensesByPrivacy } from '../../utils/storage';
import { formatCurrency, formatDateBR } from '../../utils/formatters';

interface FutureProjectionsProps {
  currentUser: UserName;
  expenses: Expense[];
  bills: Bill[];
  selectedMonth: string;
}

export const FutureProjections: React.FC<FutureProjectionsProps> = ({
  currentUser,
  expenses,
  bills,
  selectedMonth,
}) => {
  const visibleExpenses = filterExpensesByPrivacy(expenses, currentUser);
  const visibleBills = filterBillsByPrivacy(bills, currentUser);

  // 1. Despesas lançadas diretamente no mês
  const directExpenses = visibleExpenses.filter((e) => e.date.startsWith(selectedMonth));

  // 2. Projeção de despesas fixas recorrentes para o mês selecionado
  const fixedTemplates = visibleExpenses.filter((e) => e.type === 'Fixo');
  const recurringGenerated: Expense[] = [];

  fixedTemplates.forEach((template) => {
    const alreadyExists = directExpenses.some(
      (e) => e.description === template.description && e.amount === template.amount
    );
    const alreadyProjected = recurringGenerated.some(
      (e) => e.description === template.description && e.amount === template.amount
    );
    if (!alreadyExists && !alreadyProjected) {
      const [startYearStr, startMonthStr] = template.date.split('-');
      const startTotal = parseInt(startYearStr, 10) * 12 + (parseInt(startMonthStr, 10) - 1);

      const [targetYearStr, targetMonthStr] = selectedMonth.split('-');
      const targetTotal = parseInt(targetYearStr, 10) * 12 + (parseInt(targetMonthStr, 10) - 1);

      if (targetTotal >= startTotal) {
        const diffMonths = targetTotal - startTotal;
        const duration = template.durationMonths;
        if (duration === 'indefinite' || (typeof duration === 'number' && diffMonths < duration)) {
          const dueDay = template.dueDay || 10;
          recurringGenerated.push({
            ...template,
            id: `proj-${template.id}-${selectedMonth}`,
            date: `${selectedMonth}-${String(dueDay).padStart(2, '0')}`,
          });
        }
      }
    }
  });

  const allMonthExpenses = [...directExpenses, ...recurringGenerated];
  const totalExpenses = allMonthExpenses.reduce((acc, e) => acc + e.amount, 0);

  // Contas agendadas no mês
  const targetBills = visibleBills
    .filter((b) => b.dueDate.startsWith(selectedMonth))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const totalBills = targetBills.reduce((acc, b) => acc + b.amount, 0);

  const totalCredit = allMonthExpenses
    .filter((e) => e.paymentMethod === 'Crédito')
    .reduce((acc, e) => acc + e.amount, 0);
  const familiaTotal = allMonthExpenses
    .filter((e) => e.category === 'Família')
    .reduce((acc, e) => acc + e.amount, 0);
  const individualTotal = allMonthExpenses
    .filter((e) => e.category === 'Individual')
    .reduce((acc, e) => acc + e.amount, 0);

  return (
    <div className="space-y-4">
      {/* Resumo Previsto do Mês */}
      <section className="p-5 rounded-2xl bg-[#111726] border border-slate-800/80 space-y-4">
        <div>
          <span className="text-xs text-slate-400">Despesas previstas no mês</span>
          <div className="text-3xl font-bold text-white font-mono-nums mt-1">
            {formatCurrency(totalExpenses)}
          </div>
          {totalBills > 0 && (
            <p className="text-xs text-slate-400 mt-1">
              Contas agendadas em Pagar:{' '}
              <span className="text-amber-400 font-mono-nums font-semibold">
                {formatCurrency(totalBills)}
              </span>
            </p>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-800/80 text-xs">
          <div>
            <span className="text-slate-400 block">Família</span>
            <span className="text-sm font-semibold text-white font-mono-nums mt-0.5 block">
              {formatCurrency(familiaTotal)}
            </span>
          </div>
          <div className="border-l border-slate-800/80 pl-3">
            <span className="text-slate-400 block">Pessoal</span>
            <span className="text-sm font-semibold text-white font-mono-nums mt-0.5 block">
              {formatCurrency(individualTotal)}
            </span>
          </div>
          <div className="border-l border-slate-800/80 pl-3">
            <span className="text-slate-400 block">Crédito</span>
            <span className="text-sm font-semibold text-white font-mono-nums mt-0.5 block">
              {formatCurrency(totalCredit)}
            </span>
          </div>
        </div>
      </section>

      {/* Despesas Previstas */}
      <section className="rounded-2xl bg-[#111726] border border-slate-800/80 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800/70 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">
            Despesas previstas ({allMonthExpenses.length})
          </h3>
          <span className="text-xs text-slate-400 font-mono-nums">
            {formatCurrency(totalExpenses)}
          </span>
        </div>

        {allMonthExpenses.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-8">
            Nenhuma despesa prevista para este mês. Use as setas do mês acima para ver meses futuros.
          </p>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {allMonthExpenses.map((exp, idx) => (
              <div
                key={exp.id || idx}
                className="px-5 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white truncate">{exp.description}</p>
                  <p className="text-xs text-slate-400 mt-0.5 truncate">
                    Dia {exp.date.split('-')[2] || '10'} · {exp.userId} ·{' '}
                    {exp.category === 'Individual' ? 'Pessoal' : 'Família'} · {exp.paymentMethod}
                    {exp.type === 'Fixo' ? ' · Fixo' : ''}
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

      {/* Contas Agendadas no Mês */}
      {targetBills.length > 0 && (
        <section className="rounded-2xl bg-[#111726] border border-slate-800/80 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800/70 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              Contas agendadas ({targetBills.length})
            </h3>
            <span className="text-xs text-amber-400 font-mono-nums font-semibold">
              {formatCurrency(totalBills)}
            </span>
          </div>

          <div className="divide-y divide-slate-800/70">
            {targetBills.map((bill) => (
              <div
                key={bill.id}
                className="px-5 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white truncate">{bill.name}</p>
                  <p className="text-xs text-slate-400 mt-0.5 truncate">
                    Vence {formatDateBR(bill.dueDate)} ·{' '}
                    {bill.category === 'Individual'
                      ? `Pessoal${bill.userId ? ` (${bill.userId})` : ''}`
                      : 'Família'}
                    {bill.isPaid ? ' · Paga' : ' · Pendente'}
                  </p>
                </div>
                <span className="text-sm font-semibold text-amber-400 font-mono-nums shrink-0">
                  {formatCurrency(bill.amount)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
