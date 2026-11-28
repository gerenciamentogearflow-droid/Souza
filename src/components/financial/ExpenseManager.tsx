import React, { useState, useEffect } from 'react';
import { Expense, ExpenseCategory, ExpenseType, PaymentMethod, UserName, Bill, Income } from '../../types';
import {
  saveExpenses,
  saveBills,
  filterIncomesByPrivacy,
  filterExpensesByPrivacy,
} from '../../utils/storage';
import { formatCurrency, formatDateBR, formatMonthName, getNextMonthStr, getTodayDateStr } from '../../utils/formatters';
import {
  Plus,
  CreditCard,
  Calendar,
  Users,
  User,
  Trash2,
  Copy,
  Check,
  X,
} from 'lucide-react';

interface ExpenseManagerProps {
  currentUser: UserName;
  expenses: Expense[];
  bills: Bill[];
  incomes: Income[];
  onUpdateExpenses: (newExpenses: Expense[]) => void;
  onUpdateBills: (newBills: Bill[]) => void;
  selectedMonth: string;
  onSelectMonth?: (month: string) => void;
  openAddSignal?: number;
}

export const ExpenseManager: React.FC<ExpenseManagerProps> = ({
  currentUser,
  expenses,
  bills,
  incomes,
  onUpdateExpenses,
  onUpdateBills,
  selectedMonth,
  onSelectMonth,
  openAddSignal = 0,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [filterCategory, setFilterCategory] = useState<'all' | ExpenseCategory>('all');
  const [filterPayer, setFilterPayer] = useState<'all' | UserName>('all');

  // Form states
  const [description, setDescription] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(getTodayDateStr());
  const [spentBy, setSpentBy] = useState<UserName>(currentUser);
  const [category, setCategory] = useState<ExpenseCategory>('Família');
  const [type, setType] = useState<ExpenseType>('Variável');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Pix');

  // Para Fixo
  const [dueDayStr, setDueDayStr] = useState('10');
  const [durationMode, setDurationMode] = useState<'indefinite' | 'months'>('indefinite');
  const [durationMonthsStr, setDurationMonthsStr] = useState('12');
  const [createBillPending, setCreateBillPending] = useState(true);
  const [barcodeOrPix, setBarcodeOrPix] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setSpentBy(currentUser);
  }, [currentUser]);

  useEffect(() => {
    if (openAddSignal > 0) {
      setShowAddForm(true);
    }
  }, [openAddSignal]);

  const handleCopyPaymentCode = async (id: string, text?: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback visual
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  // Privacidade: Família aparece para os dois; Pessoal só aparece para o dono
  const visibleExpenses = filterExpensesByPrivacy(expenses, currentUser);

  // Filtros do mês
  const monthExpenses = visibleExpenses.filter((e) => e.date.substring(0, 7) === selectedMonth);
  const filteredList = monthExpenses.filter((e) => {
    if (filterCategory !== 'all' && e.category !== filterCategory) return false;
    if (filterPayer !== 'all' && e.userId !== filterPayer) return false;
    return true;
  });

  const totalMonth = monthExpenses.reduce((acc, curr) => acc + curr.amount, 0);
  const visibleIncomes = filterIncomesByPrivacy(incomes, currentUser);
  const monthIncomes = visibleIncomes.filter((i) => i.date.startsWith(selectedMonth));
  const totalRecebido = monthIncomes.reduce((acc, i) => acc + i.amount, 0);
  const saldoRestante = totalRecebido - totalMonth;

  const totalFamilia = monthExpenses
    .filter((e) => e.category === 'Família')
    .reduce((acc, e) => acc + e.amount, 0);
  const totalIndividual = monthExpenses
    .filter((e) => e.category === 'Individual')
    .reduce((acc, e) => acc + e.amount, 0);
  const totalCreditoNextMonth = monthExpenses
    .filter((e) => e.paymentMethod === 'Crédito')
    .reduce((acc, e) => acc + e.amount, 0);

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAmount = parseFloat(amountStr.replace(',', '.'));
    if (isNaN(cleanAmount) || cleanAmount <= 0) return;

    const baseTime = Date.now();
    const effectiveOwner: UserName = category === 'Individual' ? currentUser : spentBy;
    const newExpenses: Expense[] = [];
    const newBills: Bill[] = [];

    if (type === 'Fixo') {
      const parsedDay = parseInt(dueDayStr, 10);
      const validDueDay = !isNaN(parsedDay) && parsedDay >= 1 && parsedDay <= 31 ? parsedDay : 10;
      const parsedMonths = parseInt(durationMonthsStr, 10);
      const validMonths =
        durationMode === 'indefinite'
          ? 12
          : !isNaN(parsedMonths) && parsedMonths >= 1
          ? parsedMonths
          : 12;

      const [startYearStr, startMonthStr] = date.split('-');
      const startYear = parseInt(startYearStr, 10);
      const startMonth = parseInt(startMonthStr, 10);

      for (let i = 0; i < validMonths; i++) {
        const totalMonths = startYear * 12 + (startMonth - 1) + i;
        const targetYear = Math.floor(totalMonths / 12);
        const targetMonth = (totalMonths % 12) + 1;
        const targetMonthStr = `${targetYear}-${String(targetMonth).padStart(2, '0')}`;
        const targetDate = `${targetMonthStr}-${String(validDueDay).padStart(2, '0')}`;

        newExpenses.push({
          id: `exp-${baseTime}-${i}`,
          description: description.trim(),
          amount: cleanAmount,
          date: targetDate,
          userId: effectiveOwner,
          category,
          type,
          paymentMethod,
          dueDay: validDueDay,
          durationMonths: durationMode === 'indefinite' ? 'indefinite' : validMonths,
          barcodeOrPix: barcodeOrPix.trim() || undefined,
          isNextMonthInvoice: paymentMethod === 'Crédito',
          createdAt: baseTime,
        });

        if (createBillPending) {
          const isFinitePlan = durationMode === 'months';
          newBills.push({
            id: `bill-${baseTime}-${i}`,
            name: description.trim(),
            amount: cleanAmount,
            dueDate: targetDate,
            barcodeOrPix: barcodeOrPix.trim() || undefined,
            isPaid: false,
            category,
            userId: effectiveOwner,
            ...(isFinitePlan
              ? {
                  isInstallment: true,
                  installmentCurrent: i + 1,
                  installmentTotal: validMonths,
                  installmentAmount: cleanAmount,
                }
              : { isInstallment: false }),
            createdAt: baseTime,
          });
        }
      }
    } else {
      newExpenses.push({
        id: `exp-${baseTime}`,
        description: description.trim(),
        amount: cleanAmount,
        date,
        userId: effectiveOwner,
        category,
        type,
        paymentMethod,
        isNextMonthInvoice: paymentMethod === 'Crédito',
        createdAt: baseTime,
      });
    }

    const updatedExpenses = [...newExpenses, ...expenses];
    saveExpenses(updatedExpenses);
    onUpdateExpenses(updatedExpenses);

    if (newBills.length > 0) {
      const updatedBills = [...newBills, ...bills];
      saveBills(updatedBills);
      onUpdateBills(updatedBills);
    }

    const createdMonth = date.substring(0, 7);
    if (onSelectMonth && createdMonth && createdMonth !== selectedMonth && /^\d{4}-\d{2}$/.test(createdMonth)) {
      onSelectMonth(createdMonth);
    }

    setDescription('');
    setAmountStr('');
    setBarcodeOrPix('');
    setShowAddForm(false);
  };

  const handleDeleteExpense = (id: string) => {
    const updated = expenses.filter((e) => e.id !== id);
    saveExpenses(updated);
    onUpdateExpenses(updated);
    setConfirmDeleteId(null);
  };

  return (
    <div className="space-y-4">
      {/* Resumo Limpo + Botão Novo Gasto */}
      <section className="p-5 rounded-2xl bg-[#111726] border border-slate-800/80 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <span className="text-xs text-slate-400">Gastos do mês</span>
            <div className="text-2xl sm:text-3xl font-bold text-rose-400 font-mono-nums mt-0.5">
              {formatCurrency(totalMonth)}
            </div>
            {totalRecebido > 0 && (
              <p className="text-xs text-slate-400 mt-1">
                Saldo restante:{' '}
                <span
                  className={`font-mono-nums font-semibold ${
                    saldoRestante >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {formatCurrency(saldoRestante)}
                </span>
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showAddForm ? 'Fechar' : 'Novo gasto'}</span>
          </button>
        </div>

        <div className="pt-3.5 border-t border-slate-800/80 flex items-center justify-between gap-4 text-xs">
          <div>
            <span className="text-slate-400">Família: </span>
            <span className="font-semibold text-slate-200 font-mono-nums">
              {formatCurrency(totalFamilia)}
            </span>
          </div>
          <div>
            <span className="text-slate-400">Pessoal: </span>
            <span className="font-semibold text-slate-200 font-mono-nums">
              {formatCurrency(totalIndividual)}
            </span>
          </div>
        </div>

        {totalCreditoNextMonth > 0 && (
          <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-400 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-slate-300" />
              Fatura próx. mês ({getNextMonthStr(selectedMonth)})
            </span>
            <span className="font-semibold text-white font-mono-nums">
              {formatCurrency(totalCreditoNextMonth)}
            </span>
          </div>
        )}
      </section>

      {/* Formulário de Novo Gasto */}
      {showAddForm && (
        <form
          onSubmit={handleAddExpense}
          className="p-5 rounded-2xl bg-[#111726] border border-slate-700/80 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Novo gasto</h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Cancelar
            </button>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Descrição</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Supermercado, Luz, Combustível, Farmácia"
              className="w-full min-h-[44px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Valor (R$)</label>
              <input
                type="number"
                step="0.01"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0,00"
                className="w-full min-h-[44px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono-nums"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Data</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Categoria</label>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0a0d14] rounded-xl border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setCategory('Família')}
                    className={`min-h-[36px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                      category === 'Família' ? 'bg-slate-200 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Users className="w-3 h-3" />
                    <span>Família</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCategory('Individual');
                      setSpentBy(currentUser);
                    }}
                    className={`min-h-[36px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                      category === 'Individual' ? 'bg-slate-200 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <User className="w-3 h-3" />
                    <span>Pessoal</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Quem gastou</label>
                {category === 'Individual' ? (
                  <div className="min-h-[44px] px-3 rounded-xl bg-[#0a0d14] border border-slate-800 flex items-center text-xs font-semibold text-slate-200">
                    {currentUser} (só você vê)
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0a0d14] rounded-xl border border-slate-800">
                    {(['Mafran', 'Naiely'] as UserName[]).map((person) => (
                      <button
                        key={person}
                        type="button"
                        onClick={() => setSpentBy(person)}
                        className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          spentBy === person ? 'bg-slate-200 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {person}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Tipo: Pontual ou Fixo */}
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Frequência</label>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0a0d14] rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => setType('Variável')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  type === 'Variável' ? 'bg-slate-200 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Pontual
              </button>
              <button
                type="button"
                onClick={() => setType('Fixo')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  type === 'Fixo' ? 'bg-slate-200 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Fixo mensal
              </button>
            </div>
          </div>

          {type === 'Fixo' && (
            <div className="pt-3 border-t border-slate-800/80 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Dia de vencimento</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={dueDayStr}
                    placeholder="10"
                    onChange={(e) => setDueDayStr(e.target.value.replace(/[^0-9]/g, ''))}
                    className="w-full min-h-[42px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3 text-sm text-white font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Duração</label>
                  <select
                    value={durationMode}
                    onChange={(e) => setDurationMode(e.target.value as 'indefinite' | 'months')}
                    className="w-full min-h-[42px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3 text-xs text-white"
                  >
                    <option value="indefinite">Todo mês (sem fim)</option>
                    <option value="months">Definir meses</option>
                  </select>
                </div>
              </div>

              {durationMode === 'months' && (
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Quantos meses?</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={durationMonthsStr}
                    placeholder="12"
                    onChange={(e) => setDurationMonthsStr(e.target.value.replace(/[^0-9]/g, ''))}
                    className="w-full min-h-[42px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3 text-sm text-white font-mono-nums"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Código de barras ou Pix (opcional)
                </label>
                <textarea
                  rows={2}
                  value={barcodeOrPix}
                  onChange={(e) => setBarcodeOrPix(e.target.value)}
                  placeholder="Cole o código do boleto ou Pix"
                  className="w-full bg-[#0a0d14] border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 font-mono-nums"
                />
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createBillPending}
                  onChange={(e) => setCreateBillPending(e.target.checked)}
                  className="rounded border-slate-700 text-emerald-500 focus:ring-0 w-4 h-4"
                />
                <span>Adicionar também na aba Pagar</span>
              </label>
            </div>
          )}

          {/* Forma de Pagamento */}
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Forma de pagamento</label>
            <div className="grid grid-cols-4 gap-1.5 p-1 bg-[#0a0d14] rounded-xl border border-slate-800">
              {(['Pix', 'Dinheiro', 'Débito', 'Crédito'] as PaymentMethod[]).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    paymentMethod === method
                      ? 'bg-slate-200 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
            {paymentMethod === 'Crédito' && (
              <p className="text-xs text-slate-400 mt-1.5">
                Somado automaticamente na fatura do próximo mês ({getNextMonthStr(selectedMonth)}).
              </p>
            )}
          </div>

          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
          >
            Salvar gasto
          </button>
        </form>
      )}

      {/* Filtros Limpos */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
        <button
          type="button"
          onClick={() => setFilterCategory('all')}
          className={`min-h-[34px] px-3 rounded-lg font-medium whitespace-nowrap cursor-pointer transition-colors ${
            filterCategory === 'all'
              ? 'bg-slate-800 text-white border border-slate-700'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Todos ({monthExpenses.length})
        </button>
        <button
          type="button"
          onClick={() => setFilterCategory('Família')}
          className={`min-h-[34px] px-3 rounded-lg font-medium whitespace-nowrap cursor-pointer transition-colors ${
            filterCategory === 'Família'
              ? 'bg-slate-800 text-white border border-slate-700'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Família
        </button>
        <button
          type="button"
          onClick={() => setFilterCategory('Individual')}
          className={`min-h-[34px] px-3 rounded-lg font-medium whitespace-nowrap cursor-pointer transition-colors ${
            filterCategory === 'Individual'
              ? 'bg-slate-800 text-white border border-slate-700'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Pessoal
        </button>
        <span className="text-slate-700 px-0.5">|</span>
        {(['Mafran', 'Naiely'] as UserName[]).map((person) => (
          <button
            key={person}
            type="button"
            onClick={() => setFilterPayer(filterPayer === person ? 'all' : person)}
            className={`min-h-[34px] px-3 rounded-lg font-medium whitespace-nowrap cursor-pointer transition-colors ${
              filterPayer === person
                ? 'bg-slate-800 text-white border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {person}
          </button>
        ))}
      </div>

      {/* Lista de Gastos em Container Único com Divisórias */}
      {filteredList.length === 0 ? (
        <div className="p-6 text-center rounded-2xl bg-[#111726] border border-slate-800/80 space-y-3">
          <div>
            <p className="text-sm font-semibold text-slate-200">Nenhum gasto neste mês</p>
            <p className="text-xs text-slate-500 mt-1">
              {visibleExpenses.length > monthExpenses.length
                ? `Existem ${visibleExpenses.length - monthExpenses.length} gasto(s) em outros meses.`
                : 'Toque em "Novo gasto" para lançar uma despesa.'}
            </p>
          </div>
          {onSelectMonth && visibleExpenses.length > monthExpenses.length && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {Array.from(
                new Set(
                  visibleExpenses
                    .map((e) => e.date?.substring(0, 7))
                    .filter((m): m is string => Boolean(m && m !== selectedMonth && /^\d{4}-\d{2}$/.test(m)))
                )
              )
                .sort()
                .slice(0, 4)
                .map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onSelectMonth(m)}
                    className="min-h-[38px] px-3 rounded-xl bg-[#0a0d14] hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 capitalize flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>{formatMonthName(m)}</span>
                  </button>
                ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111726] border border-slate-800/80 divide-y divide-slate-800/70 overflow-hidden">
          {filteredList.map((exp) => (
            <div
              key={exp.id}
              className="px-4 py-3.5 flex items-center justify-between gap-3"
            >
              {confirmDeleteId === exp.id ? (
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="text-xs text-rose-300 truncate">
                    Apagar "{exp.description}"?
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[34px] px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteExpense(exp.id)}
                      className="min-h-[34px] px-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 text-xs font-semibold cursor-pointer"
                    >
                      Apagar
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">{exp.description}</p>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">
                      {formatDateBR(exp.date)} · {exp.userId} ·{' '}
                      {exp.category === 'Individual' ? 'Pessoal' : 'Família'} · {exp.paymentMethod}
                      {exp.type === 'Fixo' ? ' · Fixo' : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-bold text-rose-400 font-mono-nums mr-1">
                      -{formatCurrency(exp.amount)}
                    </span>

                    {exp.barcodeOrPix && (
                      <button
                        type="button"
                        onClick={() => handleCopyPaymentCode(exp.id, exp.barcodeOrPix)}
                        title="Copiar código"
                        className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                          copiedId === exp.id
                            ? 'bg-emerald-500 text-slate-950'
                            : 'text-slate-400 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        {copiedId === exp.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(exp.id)}
                      aria-label="Excluir gasto"
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
