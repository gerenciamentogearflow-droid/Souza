import React, { useState, useEffect } from 'react';
import { Bill, Expense, ExpenseCategory, UserName } from '../../types';
import {
  saveBills,
  filterBillsByPrivacy,
  filterExpensesByPrivacy,
} from '../../utils/storage';
import {
  formatCurrency,
  formatDateBR,
  getBillDueStatus,
  getTodayDateStr,
  formatMonthName,
} from '../../utils/formatters';
import { MonthBar } from '../MonthBar';
import {
  CheckCircle2,
  Copy,
  Check,
  Plus,
  Trash2,
  Layers,
  Calendar,
  Repeat,
  Users,
  User,
  X,
} from 'lucide-react';

interface BillsPaymentAreaProps {
  currentUser: UserName;
  bills: Bill[];
  expenses?: Expense[];
  onUpdateBills: (newBills: Bill[]) => void;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  openAddSignal?: number;
}

export const BillsPaymentArea: React.FC<BillsPaymentAreaProps> = ({
  currentUser,
  bills,
  expenses = [],
  onUpdateBills,
  selectedMonth,
  onSelectMonth,
  openAddSignal = 0,
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<'pending' | 'paid' | 'all'>('pending');
  const [filterCategory, setFilterCategory] = useState<'all' | ExpenseCategory>('all');

  // Form states
  const [name, setName] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [dueDate, setDueDate] = useState(`${selectedMonth}-10`);
  const [barcodeOrPix, setBarcodeOrPix] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Família');
  const [billMode, setBillMode] = useState<'single' | 'recurring' | 'installment'>('single');
  const [totalInstallmentsStr, setTotalInstallmentsStr] = useState('12');
  const [currentInstallmentStr, setCurrentInstallmentStr] = useState('1');
  const [installmentAmountStr, setInstallmentAmountStr] = useState('');

  useEffect(() => {
    if (openAddSignal > 0) {
      setShowAddModal(true);
    }
  }, [openAddSignal]);

  useEffect(() => {
    setDueDate((prev) => {
      const dayPart = prev?.split('-')[2] || '10';
      return `${selectedMonth}-${dayPart}`;
    });
  }, [selectedMonth]);

  // Privacidade: Família aparece para os dois; Pessoal só aparece para o dono
  const visibleBills = filterBillsByPrivacy(bills, currentUser);
  const visibleExpenses = filterExpensesByPrivacy(expenses, currentUser);

  // Identifica contas fixas recorrentes para nunca tratá-las como dívida parcelada
  const indefiniteFixedKeys = new Set(
    visibleExpenses
      .filter((e) => e.type === 'Fixo' && e.durationMonths === 'indefinite')
      .map((e) => `${e.description.trim().toLowerCase()}|${e.amount}`)
  );

  const recurringBillNameCounts = visibleBills.reduce<Record<string, number>>((acc, b) => {
    if (!b.isInstallment) {
      const key = b.name.trim().toLowerCase();
      acc[key] = (acc[key] || 0) + 1;
    }
    return acc;
  }, {});

  const isRecurringFixedBill = (bill: Bill): boolean => {
    const expenseKey = `${bill.name.trim().toLowerCase()}|${bill.amount}`;
    if (indefiniteFixedKeys.has(expenseKey)) return true;
    if (!bill.isInstallment) {
      const nameKey = bill.name.trim().toLowerCase();
      return (recurringBillNameCounts[nameKey] || 0) > 1;
    }
    return false;
  };

  // Filtra estritamente pelo mês de referência (usando apenas contas visíveis)
  const allMonthBills = visibleBills
    .filter((b) => b.dueDate.startsWith(selectedMonth))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const monthBills =
    filterCategory === 'all'
      ? allMonthBills
      : allMonthBills.filter((b) => (b.category || 'Família') === filterCategory);
  const pendingBills = monthBills.filter((b) => !b.isPaid);
  const paidBills = monthBills.filter((b) => b.isPaid);

  const filteredBills =
    filterTab === 'pending'
      ? pendingBills
      : filterTab === 'paid'
      ? paidBills
      : monthBills;

  const totalPendingAmount = pendingBills.reduce((acc, b) => acc + b.amount, 0);

  // Atalhos rápidos para outros meses com contas em aberto
  const otherMonthsSummary = Array.from(
    new Set(
      visibleBills
        .filter(
          (b) =>
            !b.dueDate.startsWith(selectedMonth) &&
            !b.isPaid &&
            (filterCategory === 'all' || (b.category || 'Família') === filterCategory)
        )
        .map((b) => b.dueDate?.substring(0, 7))
        .filter((m): m is string => Boolean(m && /^\d{4}-\d{2}$/.test(m)))
    )
  )
    .sort()
    .map((m) => {
      const items = visibleBills.filter(
        (b) =>
          b.dueDate.startsWith(m) &&
          !b.isPaid &&
          (filterCategory === 'all' || (b.category || 'Família') === filterCategory)
      );
      return {
        month: m,
        count: items.length,
        total: items.reduce((acc, b) => acc + b.amount, 0),
      };
    });

  const handleCopyCode = async (id: string, text?: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback visual
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleTogglePaid = (bill: Bill) => {
    let updated: Bill[];

    const isFixedRecurring = isRecurringFixedBill(bill);
    const hasNextInstallmentSibling =
      bill.isInstallment &&
      bill.installmentCurrent &&
      bill.installmentTotal &&
      bills.some(
        (other) =>
          other.id !== bill.id &&
          other.name === bill.name &&
          other.installmentTotal === bill.installmentTotal &&
          other.installmentCurrent === (bill.installmentCurrent || 0) + 1
      );

    if (
      !isFixedRecurring &&
      !bill.isPaid &&
      bill.isInstallment &&
      bill.installmentCurrent &&
      bill.installmentTotal &&
      !hasNextInstallmentSibling &&
      bill.installmentCurrent < bill.installmentTotal
    ) {
      const [yearStr, monthStr, dayStr] = bill.dueDate.split('-');
      let nextYear = parseInt(yearStr, 10);
      let nextMonth = parseInt(monthStr, 10) + 1;
      if (nextMonth > 12) {
        nextMonth = 1;
        nextYear += 1;
      }
      const nextDueDate = `${nextYear}-${String(nextMonth).padStart(2, '0')}-${dayStr || '10'}`;

      updated = bills.map((b) =>
        b.id === bill.id
          ? {
              ...b,
              installmentCurrent: (b.installmentCurrent || 1) + 1,
              dueDate: nextDueDate,
              isPaid: false,
              paidAt: getTodayDateStr(),
            }
          : b
      );
    } else {
      updated = bills.map((b) =>
        b.id === bill.id
          ? {
              ...b,
              isPaid: !b.isPaid,
              paidAt: !b.isPaid ? getTodayDateStr() : undefined,
            }
          : b
      );
    }

    saveBills(updated);
    onUpdateBills(updated);
  };

  const handleDeleteBill = (id: string) => {
    const updated = bills.filter((b) => b.id !== id);
    saveBills(updated);
    onUpdateBills(updated);
    setConfirmDeleteId(null);
  };

  const handleAddBill = (e: React.FormEvent) => {
    e.preventDefault();
    const isInstallmentMode = billMode === 'installment';
    const cleanAmount = isInstallmentMode
      ? parseFloat(installmentAmountStr.replace(',', '.'))
      : parseFloat(amountStr.replace(',', '.'));

    if (isNaN(cleanAmount) || cleanAmount <= 0) return;

    const parsedTotal = parseInt(totalInstallmentsStr, 10);
    const validTotal = !isNaN(parsedTotal) && parsedTotal >= 2 ? parsedTotal : 12;
    const parsedCurrent = parseInt(currentInstallmentStr, 10);
    const validCurrent = !isNaN(parsedCurrent) && parsedCurrent >= 1 ? parsedCurrent : 1;

    const baseTime = Date.now();
    const newBills: Bill[] = [];

    if (billMode === 'installment' || billMode === 'recurring') {
      const [startYearStr, startMonthStr, startDayStr] = dueDate.split('-');
      const startYear = parseInt(startYearStr, 10);
      const startMonth = parseInt(startMonthStr, 10);
      const dayStr = startDayStr || '10';

      const countToGenerate =
        billMode === 'recurring' ? 12 : Math.max(1, validTotal - validCurrent + 1);

      for (let i = 0; i < countToGenerate; i++) {
        const totalMonths = startYear * 12 + (startMonth - 1) + i;
        const targetYear = Math.floor(totalMonths / 12);
        const targetMonth = (totalMonths % 12) + 1;
        const targetDueDate = `${targetYear}-${String(targetMonth).padStart(2, '0')}-${dayStr}`;

        newBills.push({
          id: `bill-${baseTime}-${i}`,
          name: name.trim(),
          amount: cleanAmount,
          dueDate: targetDueDate,
          barcodeOrPix: barcodeOrPix.trim() || undefined,
          isPaid: false,
          category,
          userId: currentUser,
          isInstallment: billMode === 'installment',
          ...(billMode === 'installment'
            ? {
                installmentCurrent: validCurrent + i,
                installmentTotal: validTotal,
                installmentAmount: cleanAmount,
              }
            : {}),
          createdAt: baseTime,
        });
      }
    } else {
      newBills.push({
        id: `bill-${baseTime}`,
        name: name.trim(),
        amount: cleanAmount,
        dueDate,
        barcodeOrPix: barcodeOrPix.trim() || undefined,
        isPaid: false,
        category,
        userId: currentUser,
        createdAt: baseTime,
      });
    }

    const updated = [...newBills, ...bills];
    saveBills(updated);
    onUpdateBills(updated);

    const createdMonth = dueDate.substring(0, 7);
    if (createdMonth && /^\d{4}-\d{2}$/.test(createdMonth)) {
      onSelectMonth(createdMonth);
    }
    setFilterTab('pending');
    if (filterCategory !== 'all' && filterCategory !== category) {
      setFilterCategory('all');
    }

    setName('');
    setAmountStr('');
    setInstallmentAmountStr('');
    setBarcodeOrPix('');
    setCategory('Família');
    setBillMode('single');
    setShowAddModal(false);
  };

  return (
    <div className="space-y-5">
      {/* Cabeçalho Unificado + Seletor de Mês */}
      <MonthBar
        title="Contas a Pagar"
        selectedMonth={selectedMonth}
        onSelectMonth={onSelectMonth}
      />

      {/* Resumo Limpo + Botão Principal */}
      <div className="p-5 rounded-2xl bg-[#111726] border border-slate-800/80 flex items-center justify-between gap-4">
        <div>
          <span className="text-xs text-slate-400">A pagar neste mês</span>
          <div className="text-2xl sm:text-3xl font-bold text-amber-400 font-mono-nums mt-0.5">
            {formatCurrency(totalPendingAmount)}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {pendingBills.length} {pendingBills.length === 1 ? 'conta em aberto' : 'contas em aberto'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal((prev) => !prev)}
          className="min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-colors active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
        >
          {showAddModal ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showAddModal ? 'Fechar' : 'Nova conta'}</span>
        </button>
      </div>

      {/* Formulário de Nova Conta */}
      {showAddModal && (
        <form
          onSubmit={handleAddBill}
          className="p-5 rounded-2xl bg-[#111726] border border-slate-700/80 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Nova conta</h2>
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Cancelar
            </button>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Nome da conta</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Aluguel, Energia, Internet, Cartão"
              className="w-full min-h-[44px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              required
            />
          </div>

          {/* De quem é a conta */}
          <div className="space-y-2">
            <label className="block text-xs text-slate-400">De quem é esta conta?</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCategory('Família')}
                className={`min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  category === 'Família'
                    ? 'bg-slate-200 text-slate-950'
                    : 'bg-[#0a0d14] text-slate-400 border border-slate-800 hover:text-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Da Família</span>
              </button>
              <button
                type="button"
                onClick={() => setCategory('Individual')}
                className={`min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  category === 'Individual'
                    ? 'bg-slate-200 text-slate-950'
                    : 'bg-[#0a0d14] text-slate-400 border border-slate-800 hover:text-slate-200'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Pessoal</span>
              </button>
            </div>

            {category === 'Individual' ? (
              <p className="text-xs text-slate-400">
                Conta pessoal de <span className="text-slate-200 font-medium">{currentUser}</span> — visível apenas nesta conta.
              </p>
            ) : (
              <p className="text-xs text-slate-400">
                Conta da família — visível para Mafran e Naiely.
              </p>
            )}
          </div>

          {/* Frequência */}
          <div className="space-y-2.5">
            <label className="block text-xs text-slate-400">Frequência</label>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0a0d14] rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => setBillMode('single')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  billMode === 'single' ? 'bg-slate-200 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Única
              </button>
              <button
                type="button"
                onClick={() => setBillMode('recurring')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                  billMode === 'recurring' ? 'bg-slate-200 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>Fixa</span>
              </button>
              <button
                type="button"
                onClick={() => setBillMode('installment')}
                className={`min-h-[38px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                  billMode === 'installment' ? 'bg-slate-200 text-slate-950' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Parcelada</span>
              </button>
            </div>

            {billMode === 'recurring' && (
              <p className="text-xs text-slate-400">
                Repete todo mês com o valor mensal informado, sem somar meses futuros no total do mês.
              </p>
            )}

            {billMode === 'installment' && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Parcela atual</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={currentInstallmentStr}
                    placeholder="1"
                    onChange={(e) => setCurrentInstallmentStr(e.target.value.replace(/[^0-9]/g, ''))}
                    className="w-full min-h-[42px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3 text-sm text-white font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Total</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={totalInstallmentsStr}
                    placeholder="12"
                    onChange={(e) => setTotalInstallmentsStr(e.target.value.replace(/[^0-9]/g, ''))}
                    className="w-full min-h-[42px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3 text-sm text-white font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Valor/mês</label>
                  <input
                    type="number"
                    step="0.01"
                    value={installmentAmountStr}
                    onChange={(e) => setInstallmentAmountStr(e.target.value)}
                    placeholder="0,00"
                    className="w-full min-h-[42px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3 text-sm text-white font-mono-nums"
                    required
                  />
                </div>
              </div>
            )}
          </div>

          <div className={billMode !== 'installment' ? 'grid grid-cols-2 gap-3' : ''}>
            {billMode !== 'installment' && (
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">
                  {billMode === 'recurring' ? 'Valor mensal (R$)' : 'Valor (R$)'}
                </label>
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
            )}

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Vencimento</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">
              Código de barras ou Pix (opcional)
            </label>
            <textarea
              rows={2}
              value={barcodeOrPix}
              onChange={(e) => setBarcodeOrPix(e.target.value)}
              placeholder="Cole o código do boleto ou Pix Copia e Cola"
              className="w-full bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono-nums"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
          >
            Salvar conta
          </button>
        </form>
      )}

      {/* Filtros Limpos: Status + Família/Pessoal */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-3 gap-1 p-1 bg-[#111726] rounded-xl border border-slate-800/80">
          <button
            type="button"
            onClick={() => setFilterTab('pending')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              filterTab === 'pending' ? 'bg-slate-200 text-slate-950' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Pendentes ({pendingBills.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('paid')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              filterTab === 'paid' ? 'bg-slate-200 text-slate-950' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Pagas ({paidBills.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              filterTab === 'all' ? 'bg-slate-200 text-slate-950' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Todas ({monthBills.length})
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {(
            [
              { id: 'all', label: 'Todas' },
              { id: 'Família', label: 'Família' },
              { id: 'Individual', label: 'Pessoal' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilterCategory(item.id)}
              className={`min-h-[34px] px-3 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filterCategory === item.id
                  ? 'bg-slate-800 text-white border border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de Contas do Mês */}
      {filteredBills.length === 0 ? (
        <div className="p-6 text-center rounded-2xl bg-[#111726] border border-slate-800/80 space-y-4">
          <div>
            <CheckCircle2 className="w-7 h-7 text-emerald-400/70 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-200">
              {filterTab === 'paid'
                ? 'Nenhuma conta paga neste mês'
                : 'Nenhuma conta pendente neste mês'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {otherMonthsSummary.length > 0 && filterTab !== 'paid'
                ? 'Há contas agendadas em outros meses:'
                : 'Tudo em dia para este período.'}
            </p>
          </div>

          {otherMonthsSummary.length > 0 && filterTab !== 'paid' && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {otherMonthsSummary.slice(0, 4).map((entry) => (
                <button
                  key={entry.month}
                  type="button"
                  onClick={() => {
                    onSelectMonth(entry.month);
                    setFilterTab('pending');
                  }}
                  className="min-h-[40px] px-3 py-2 rounded-xl bg-[#0a0d14] hover:bg-slate-800 border border-slate-800 text-xs text-slate-200 capitalize flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{formatMonthName(entry.month)}</span>
                  <span className="text-amber-400 font-mono-nums font-semibold">
                    {formatCurrency(entry.total)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBills.map((bill) => {
            const dueStatus = getBillDueStatus(bill.dueDate, bill.isPaid);
            const isFixedRecurring = isRecurringFixedBill(bill);
            const showAsInstallment = Boolean(bill.isInstallment) && !isFixedRecurring;

            return (
              <div
                key={bill.id}
                className={`p-4 rounded-2xl bg-[#111726] border transition-colors ${
                  bill.isPaid
                    ? 'border-slate-800/60 opacity-75'
                    : dueStatus.status === 'overdue'
                    ? 'border-rose-500/40'
                    : 'border-slate-800/80'
                }`}
              >
                {/* Cabeçalho limpo sem sanduíche de pílulas */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-white truncate">{bill.name}</h3>
                    <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5 flex-wrap">
                      <span>Vence {formatDateBR(bill.dueDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          bill.isPaid
                            ? 'text-emerald-400'
                            : dueStatus.status === 'overdue'
                            ? 'text-rose-400 font-medium'
                            : 'text-slate-300'
                        }
                      >
                        {dueStatus.label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={bill.category === 'Individual' ? 'text-amber-300' : 'text-slate-300'}>
                        {bill.category === 'Individual'
                          ? `Pessoal${bill.userId ? ` (${bill.userId})` : ''}`
                          : 'Família'}
                      </span>
                      {isFixedRecurring && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-300">Fixo mensal</span>
                        </>
                      )}
                      {showAsInstallment && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-300 font-mono-nums">
                            Parcela {bill.installmentCurrent}/{bill.installmentTotal}
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-base font-bold text-white font-mono-nums">
                      {formatCurrency(bill.amount)}
                    </div>
                  </div>
                </div>

                {/* Progresso discreto apenas para parcelamentos reais */}
                {showAsInstallment && (
                  <div className="mt-3 w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{
                        width: `${
                          ((bill.installmentCurrent || 1) / (bill.installmentTotal || 1)) * 100
                        }%`,
                      }}
                    />
                  </div>
                )}

                {/* Código de barras / Pix (linha limpa sem caixa aninhada pesada) */}
                {bill.barcodeOrPix && (
                  <div className="mt-3 pt-3 border-t border-slate-800/70 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] text-slate-500 block">Código / Pix</span>
                      <p className="text-xs text-slate-300 font-mono-nums truncate mt-0.5">
                        {bill.barcodeOrPix}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyCode(bill.id, bill.barcodeOrPix)}
                      className={`min-h-[38px] px-3 rounded-xl font-semibold text-xs flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer ${
                        copiedId === bill.id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      {copiedId === bill.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Ações */}
                <div className="mt-3 pt-3 border-t border-slate-800/70 flex items-center justify-between gap-2">
                  {confirmDeleteId === bill.id ? (
                    <div className="flex items-center gap-2 w-full">
                      <span className="text-xs text-rose-300 flex-1">Apagar esta conta?</span>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[38px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBill(bill.id)}
                        className="min-h-[38px] px-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 text-xs font-semibold cursor-pointer"
                      >
                        Confirmar
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(bill.id)}
                        aria-label="Excluir conta"
                        className="min-h-[42px] min-w-[42px] flex items-center justify-center text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTogglePaid(bill)}
                        className={`flex-1 min-h-[42px] px-4 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                          bill.isPaid
                            ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {bill.isPaid
                            ? 'Desmarcar pagamento'
                            : showAsInstallment
                            ? `Pagar parcela (${bill.installmentCurrent}/${bill.installmentTotal})`
                            : 'Marcar como paga'}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
