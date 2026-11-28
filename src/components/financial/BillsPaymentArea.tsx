import React, { useState, useEffect } from 'react';
import { Bill, Expense, ExpenseCategory, UserName } from '../../types';
import { saveBills } from '../../utils/storage';
import {
  formatCurrency,
  formatDateBR,
  getBillDueStatus,
  getTodayDateStr,
  formatMonthName,
  getNextMonthStr,
  getPreviousMonthStr,
} from '../../utils/formatters';
import {
  CheckCircle2,
  Copy,
  Check,
  Plus,
  Trash2,
  Clock,
  Layers,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Repeat,
  Users,
  User,
} from 'lucide-react';

interface BillsPaymentAreaProps {
  currentUser: UserName;
  bills: Bill[];
  expenses?: Expense[];
  onUpdateBills: (newBills: Bill[]) => void;
  selectedMonth: string;
  onSelectMonth?: (month: string) => void;
}

export const BillsPaymentArea: React.FC<BillsPaymentAreaProps> = ({
  currentUser,
  bills,
  expenses = [],
  onUpdateBills,
  selectedMonth,
  onSelectMonth,
}) => {
  const [localMonth, setLocalMonth] = useState<string>(selectedMonth);
  const viewingMonth = onSelectMonth ? selectedMonth : localMonth;
  const changeViewingMonth = (nextMonth: string) => {
    setLocalMonth(nextMonth);
    if (onSelectMonth) onSelectMonth(nextMonth);
  };

  const [showAddModal, setShowAddModal] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [filterTab, setFilterTab] = useState<'pending' | 'paid' | 'all'>('pending');
  const [filterCategory, setFilterCategory] = useState<'all' | ExpenseCategory>('all');

  // Form states
  const [name, setName] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [dueDate, setDueDate] = useState(`${viewingMonth}-10`);
  const [barcodeOrPix, setBarcodeOrPix] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Família');
  const [ownerUser, setOwnerUser] = useState<UserName>(currentUser);
  const [billMode, setBillMode] = useState<'single' | 'recurring' | 'installment'>('single');
  const [totalInstallmentsStr, setTotalInstallmentsStr] = useState('12');
  const [currentInstallmentStr, setCurrentInstallmentStr] = useState('1');
  const [installmentAmountStr, setInstallmentAmountStr] = useState('');

  // Mantém o usuário padrão sincronizado ao trocar de conta logada
  useEffect(() => {
    setOwnerUser(currentUser);
  }, [currentUser]);

  // Mantém a data padrão do formulário sincronizada ao trocar o mês visualizado
  useEffect(() => {
    setDueDate((prev) => {
      const dayPart = prev?.split('-')[2] || '10';
      return `${viewingMonth}-${dayPart}`;
    });
  }, [viewingMonth]);

  // Identifica despesas fixas recorrentes (indeterminadas) para não exibi-las como dívida parcelada acumulada
  const indefiniteFixedKeys = new Set(
    expenses
      .filter((e) => e.type === 'Fixo' && e.durationMonths === 'indefinite')
      .map((e) => `${e.description.trim().toLowerCase()}|${e.amount}`)
  );

  // Conta ocorrências mensais de contas não parceladas com mesmo nome para exibir selo "Fixo mensal"
  const recurringBillNameCounts = bills.reduce<Record<string, number>>((acc, b) => {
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

  // Filtra SEMPRE pelo mês de referência (nunca soma 12 meses futuros no total do mês)
  const allMonthBills = bills
    .filter((b) => b.dueDate.startsWith(viewingMonth))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const monthBills =
    filterCategory === 'all'
      ? allMonthBills
      : allMonthBills.filter((b) => (b.category || 'Família') === filterCategory);
  const pendingBills = monthBills.filter((b) => !b.isPaid);
  const paidBills = monthBills.filter((b) => b.isPaid);

  // Lista exibida para o mês selecionado
  const filteredBills =
    filterTab === 'pending'
      ? pendingBills
      : filterTab === 'paid'
      ? paidBills
      : monthBills;

  // Total pendente APENAS do mês selecionado (respeitando o filtro de categoria)
  const totalPendingAmount = pendingBills.reduce((acc, b) => acc + b.amount, 0);

  // Meses com contas pendentes (para atalho rápido caso o mês atual esteja vazio)
  const otherMonthsSummary = Array.from(
    new Set(
      bills
        .filter(
          (b) =>
            !b.dueDate.startsWith(viewingMonth) &&
            !b.isPaid &&
            (filterCategory === 'all' || (b.category || 'Família') === filterCategory)
        )
        .map((b) => b.dueDate?.substring(0, 7))
        .filter((m): m is string => Boolean(m && /^\d{4}-\d{2}$/.test(m)))
    )
  )
    .sort()
    .map((m) => {
      const items = bills.filter(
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
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2500);
    } catch {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2500);
    }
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
      // Parcelamento legado em registro único: avança para a próxima parcela
      const [yearStr, monthStr, dayStr] = bill.dueDate.split('-');
      let nextYear = parseInt(yearStr, 10);
      let nextMonth = parseInt(monthStr, 10) + 1;
      if (nextMonth > 12) {
        nextMonth = 1;
        nextYear += 1;
      }
      const nextDueDate = `${nextYear}-${String(nextMonth).padStart(2, '0')}-${dayStr || '10'}`;

      updated = bills.map((b) => {
        if (b.id === bill.id) {
          return {
            ...b,
            installmentCurrent: (b.installmentCurrent || 1) + 1,
            dueDate: nextDueDate,
            isPaid: false,
            paidAt: getTodayDateStr(),
          };
        }
        return b;
      });
    } else {
      // Conta simples, fixa mensal ou parcela mensal individual: alterna pago/pendente diretamente
      updated = bills.map((b) => {
        if (b.id === bill.id) {
          return {
            ...b,
            isPaid: !b.isPaid,
            paidAt: !b.isPaid ? getTodayDateStr() : undefined,
          };
        }
        return b;
      });
    }

    saveBills(updated);
    onUpdateBills(updated);
  };

  const handleDeleteBill = (id: string) => {
    if (confirm('Deseja excluir esta conta deste mês?')) {
      const updated = bills.filter((b) => b.id !== id);
      saveBills(updated);
      onUpdateBills(updated);
    }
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

        const billItem: Bill = {
          id: `bill-${baseTime}-${i}`,
          name: name.trim(),
          amount: cleanAmount,
          dueDate: targetDueDate,
          barcodeOrPix: barcodeOrPix.trim() || undefined,
          isPaid: false,
          category,
          userId: category === 'Individual' ? ownerUser : currentUser,
          isInstallment: billMode === 'installment',
          ...(billMode === 'installment'
            ? {
                installmentCurrent: validCurrent + i,
                installmentTotal: validTotal,
                installmentAmount: cleanAmount,
              }
            : {}),
          createdAt: baseTime,
        };
        newBills.push(billItem);
      }
    } else {
      const billItem: Bill = {
        id: `bill-${baseTime}`,
        name: name.trim(),
        amount: cleanAmount,
        dueDate,
        barcodeOrPix: barcodeOrPix.trim() || undefined,
        isPaid: false,
        category,
        userId: category === 'Individual' ? ownerUser : currentUser,
        createdAt: baseTime,
      };
      newBills.push(billItem);
    }

    const updated = [...newBills, ...bills];
    saveBills(updated);
    onUpdateBills(updated);

    // Garante que a conta recém-criada fique imediatamente visível no mês escolhido
    const createdMonth = dueDate.substring(0, 7);
    if (createdMonth && /^\d{4}-\d{2}$/.test(createdMonth)) {
      changeViewingMonth(createdMonth);
    }
    setFilterTab('pending');
    if (filterCategory !== 'all' && filterCategory !== category) {
      setFilterCategory('all');
    }

    // Reset
    setName('');
    setAmountStr('');
    setInstallmentAmountStr('');
    setBarcodeOrPix('');
    setCategory('Família');
    setOwnerUser(currentUser);
    setBillMode('single');
    setShowAddModal(false);
  };

  return (
    <div className="space-y-4">
      {/* Seletor de Mês (Navegação Mês a Mês) */}
      <div className="p-3 rounded-2xl bg-[#111726] border border-slate-800 flex items-center justify-between shadow-lg">
        <button
          type="button"
          onClick={() => changeViewingMonth(getPreviousMonthStr(viewingMonth))}
          className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
          title="Mês anterior"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="text-center">
          <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider block">
            Mês de Referência
          </span>
          <span className="text-sm font-bold text-white capitalize">
            {formatMonthName(viewingMonth)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => changeViewingMonth(getNextMonthStr(viewingMonth))}
          className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
          title="Próximo mês"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Resumo de Pendências — SEMPRE mostra apenas o valor do mês de referência */}
      <div className="p-4 rounded-3xl bg-[#111726] border border-slate-800 flex items-center justify-between gap-3">
        <div>
          <span className="text-xs text-slate-400">
            Total Pendente ({formatMonthName(viewingMonth)})
          </span>
          <div className="text-2xl font-black text-amber-400 font-mono-nums">
            {formatCurrency(totalPendingAmount)}
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {pendingBills.length} conta{pendingBills.length === 1 ? '' : 's'} em aberto neste mês
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="h-11 px-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-amber-500/20 active:scale-95 transition-all cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nova Conta</span>
        </button>
      </div>

      {/* Tabs (todas referentes ao mês selecionado) */}
      <div className="flex items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => setFilterTab('pending')}
          className={`flex-1 py-2 rounded-xl font-bold transition-all cursor-pointer ${
            filterTab === 'pending'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              : 'bg-[#111726] text-slate-400 border border-slate-800'
          }`}
        >
          Pendentes ({pendingBills.length})
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('paid')}
          className={`flex-1 py-2 rounded-xl font-bold transition-all cursor-pointer ${
            filterTab === 'paid'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              : 'bg-[#111726] text-slate-400 border border-slate-800'
          }`}
        >
          Pagas ({paidBills.length})
        </button>

        <button
          type="button"
          onClick={() => setFilterTab('all')}
          className={`flex-1 py-2 rounded-xl font-bold transition-all cursor-pointer ${
            filterTab === 'all'
              ? 'bg-slate-700 text-white border border-slate-600'
              : 'bg-[#111726] text-slate-400 border border-slate-800'
          }`}
        >
          Todas ({monthBills.length})
        </button>
      </div>

      {/* Filtro rápido: Todas / Família / Pessoal */}
      <div className="flex items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => setFilterCategory('all')}
          className={`px-3 py-1.5 rounded-xl font-semibold transition-all cursor-pointer ${
            filterCategory === 'all'
              ? 'bg-slate-200 text-slate-950'
              : 'bg-[#111726] text-slate-400 border border-slate-800'
          }`}
        >
          Todas
        </button>
        <button
          type="button"
          onClick={() => setFilterCategory('Família')}
          className={`px-3 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
            filterCategory === 'Família'
              ? 'bg-blue-500 text-white shadow-sm shadow-blue-500/20'
              : 'bg-[#111726] text-slate-400 border border-slate-800'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Família</span>
        </button>
        <button
          type="button"
          onClick={() => setFilterCategory('Individual')}
          className={`px-3 py-1.5 rounded-xl font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
            filterCategory === 'Individual'
              ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/20'
              : 'bg-[#111726] text-slate-400 border border-slate-800'
          }`}
        >
          <User className="w-3.5 h-3.5" />
          <span>Pessoal</span>
        </button>
      </div>

      {/* Formulário Modal de Nova Conta / Parcelamento */}
      {showAddModal && (
        <form
          onSubmit={handleAddBill}
          className="p-5 rounded-3xl bg-[#131b2e] border border-amber-500/30 space-y-3.5 shadow-2xl animate-fade-in"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-400" />
              Cadastrar Conta ou Parcela
            </h3>
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Cancelar
            </button>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Nome da Conta / Despesa</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Condomínio, Energia, Seguro, Parcela Celular"
              className="w-full bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
              required
            />
          </div>

          {/* Categoria: Família vs Pessoal */}
          <div className="space-y-2.5">
            <label className="block text-xs text-slate-400">Esta conta é de quem?</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCategory('Família')}
                className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  category === 'Família'
                    ? 'bg-blue-500 text-white shadow-md shadow-blue-500/20'
                    : 'bg-[#0a0d14] text-slate-400 border border-slate-800'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Da Família</span>
              </button>
              <button
                type="button"
                onClick={() => setCategory('Individual')}
                className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  category === 'Individual'
                    ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20'
                    : 'bg-[#0a0d14] text-slate-400 border border-slate-800'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Pessoal</span>
              </button>
            </div>

            {category === 'Individual' && (
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => setOwnerUser('Mafran')}
                  className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    ownerUser === 'Mafran'
                      ? 'bg-emerald-500 text-slate-950 shadow-sm shadow-emerald-500/20'
                      : 'bg-[#0a0d14] text-slate-400 border border-slate-800'
                  }`}
                >
                  Pessoal · Mafran
                </button>
                <button
                  type="button"
                  onClick={() => setOwnerUser('Naiely')}
                  className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    ownerUser === 'Naiely'
                      ? 'bg-purple-500 text-white shadow-sm shadow-purple-500/20'
                      : 'bg-[#0a0d14] text-slate-400 border border-slate-800'
                  }`}
                >
                  Pessoal · Naiely
                </button>
              </div>
            )}
          </div>

          {/* Tipo de cobrança: Única, Fixa Mensal ou Parcelada */}
          <div className="p-3 rounded-2xl bg-[#0a0d14] border border-slate-800 space-y-3">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Frequência da Conta
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setBillMode('single')}
                className={`py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  billMode === 'single'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'bg-[#111726] text-slate-400 border border-slate-800'
                }`}
              >
                Única
              </button>
              <button
                type="button"
                onClick={() => setBillMode('recurring')}
                className={`py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                  billMode === 'recurring'
                    ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                    : 'bg-[#111726] text-slate-400 border border-slate-800'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>Fixa</span>
              </button>
              <button
                type="button"
                onClick={() => setBillMode('installment')}
                className={`py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                  billMode === 'installment'
                    ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                    : 'bg-[#111726] text-slate-400 border border-slate-800'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Parcelada</span>
              </button>
            </div>

            {billMode === 'recurring' && (
              <p className="text-[11px] text-indigo-300 pt-1">
                Será lançada todo mês com o valor mensal informado, sem somar meses futuros no total do mês.
              </p>
            )}

            {billMode === 'installment' && (
              <div className="pt-2 border-t border-slate-800 space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Parcela Atual</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={currentInstallmentStr}
                      placeholder="Ex: 1"
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9]/g, '');
                        setCurrentInstallmentStr(val);
                      }}
                      className="w-full bg-[#111726] border border-slate-800 rounded-xl px-2.5 py-2 text-xs text-white font-mono-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Total Parcelas</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={totalInstallmentsStr}
                      placeholder="Ex: 12"
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9]/g, '');
                        setTotalInstallmentsStr(val);
                      }}
                      className="w-full bg-[#111726] border border-slate-800 rounded-xl px-2.5 py-2 text-xs text-white font-mono-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Valor da Parcela</label>
                    <input
                      type="number"
                      step="0.01"
                      value={installmentAmountStr}
                      onChange={(e) => setInstallmentAmountStr(e.target.value)}
                      placeholder="0,00"
                      className="w-full bg-[#111726] border border-slate-800 rounded-xl px-2.5 py-2 text-xs text-white font-mono-nums"
                      required
                    />
                  </div>
                </div>
                <p className="text-[11px] text-purple-300">
                  Valor mensal: {formatCurrency(parseFloat(installmentAmountStr) || 0)} ·{' '}
                  {Math.max(
                    1,
                    (parseInt(totalInstallmentsStr, 10) || 1) -
                      (parseInt(currentInstallmentStr, 10) || 1) +
                      1
                  )}{' '}
                  parcelas a partir do mês selecionado.
                </p>
              </div>
            )}
          </div>

          {billMode !== 'installment' && (
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                {billMode === 'recurring' ? 'Valor Mensal (R$)' : 'Valor (R$)'}
              </label>
              <input
                type="number"
                step="0.01"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0,00"
                className="w-full bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 font-mono-nums"
                required
              />
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-400 mb-1">Data de Vencimento</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Código de Barras ou Chave Pix Copia e Cola
            </label>
            <textarea
              rows={2}
              value={barcodeOrPix}
              onChange={(e) => setBarcodeOrPix(e.target.value)}
              placeholder="Cole aqui a linha digitável do boleto ou o Pix Copia e Cola"
              className="w-full bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 font-mono-nums"
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-md shadow-amber-500/20 cursor-pointer"
            >
              Salvar Conta
            </button>
          </div>
        </form>
      )}

      {/* Lista de Contas do Mês */}
      <div className="space-y-3">
        {filteredBills.length === 0 ? (
          <div className="p-6 text-center rounded-3xl bg-[#111726]/60 border border-slate-800/60 space-y-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-500/50 mx-auto" />
            <div>
              <p className="text-sm font-semibold text-slate-300">
                {filterTab === 'paid'
                  ? 'Nenhuma conta paga neste mês'
                  : 'Nenhuma conta pendente neste mês!'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {otherMonthsSummary.length > 0 && filterTab !== 'paid'
                  ? 'Toque em um mês abaixo para ver as contas agendadas dele:'
                  : 'Tudo em dia para este período.'}
              </p>
            </div>

            {otherMonthsSummary.length > 0 && filterTab !== 'paid' && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {otherMonthsSummary.slice(0, 4).map((entry) => (
                  <button
                    key={entry.month}
                    type="button"
                    onClick={() => {
                      changeViewingMonth(entry.month);
                      setFilterTab('pending');
                    }}
                    className="px-3 py-2 rounded-xl bg-[#0a0d14] hover:bg-slate-800 border border-slate-800 hover:border-amber-500/40 text-xs text-slate-200 capitalize flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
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
          filteredBills.map((bill) => {
            const dueStatus = getBillDueStatus(bill.dueDate, bill.isPaid);
            const isFixedRecurring = isRecurringFixedBill(bill);
            const showAsInstallment = Boolean(bill.isInstallment) && !isFixedRecurring;
            const remainingInstallments =
              bill.installmentTotal && bill.installmentCurrent
                ? bill.installmentTotal - bill.installmentCurrent + 1
                : 0;

            return (
              <div
                key={bill.id}
                className={`p-4 rounded-3xl bg-[#111726] border transition-all ${
                  bill.isPaid
                    ? 'border-emerald-500/20 opacity-75'
                    : dueStatus.status === 'overdue'
                    ? 'border-rose-500/40 shadow-lg shadow-rose-950/20'
                    : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                {/* Header da conta */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-white">{bill.name}</h4>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full border ${dueStatus.badgeClass}`}
                      >
                        {dueStatus.label}
                      </span>
                      {isFixedRecurring && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 text-indigo-300 inline-flex items-center gap-1">
                          <Repeat className="w-2.5 h-2.5" />
                          Fixo mensal
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-400 mt-1 flex-wrap">
                      <span>Vencimento: {formatDateBR(bill.dueDate)}</span>
                      <span>·</span>
                      {bill.category === 'Individual' ? (
                        <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
                          <User className="w-3 h-3" />
                          Pessoal{bill.userId ? ` (${bill.userId})` : ''}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-blue-300 font-medium">
                          <Users className="w-3 h-3" />
                          Família
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-base font-black text-white font-mono-nums">
                      {formatCurrency(bill.amount)}
                    </div>
                    <span className="text-[10px] text-slate-500">Valor do mês</span>
                  </div>
                </div>

                {/* Se for parcelamento real (não conta fixa recorrente) */}
                {showAsInstallment && (
                  <div className="mt-3 p-3 rounded-2xl bg-[#0a0d14] border border-purple-500/20 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-purple-300 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5" />
                        Parcela {bill.installmentCurrent} de {bill.installmentTotal}
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono-nums">
                        {remainingInstallments > 0
                          ? `Faltam ${remainingInstallments} parcelas`
                          : 'Concluído'}
                      </span>
                    </div>

                    {/* Barra de progresso do parcelamento */}
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-purple-500 to-pink-500 rounded-full transition-all duration-500"
                        style={{
                          width: `${
                            ((bill.installmentCurrent || 1) / (bill.installmentTotal || 1)) * 100
                          }%`,
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Valor da parcela: {formatCurrency(bill.installmentAmount || bill.amount)}</span>
                    </div>
                  </div>
                )}

                {/* Código de Barras / Pix com botão COPIAR */}
                {bill.barcodeOrPix && (
                  <div className="mt-3 p-2.5 rounded-2xl bg-[#0a0d14] border border-slate-800/80 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] text-slate-500 block">Código / Pix</span>
                      <p className="text-xs text-slate-300 font-mono-nums truncate">
                        {bill.barcodeOrPix}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyCode(bill.id, bill.barcodeOrPix)}
                      className={`h-9 px-3.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all shrink-0 cursor-pointer ${
                        copiedId === bill.id
                          ? 'bg-emerald-500 text-slate-950 font-bold'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      {copiedId === bill.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>COPIADO!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>COPIAR</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Ações inferiores da conta */}
                <div className="mt-3.5 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleDeleteBill(bill.id)}
                    className="p-2 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTogglePaid(bill)}
                    className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md ${
                      bill.isPaid
                        ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        : showAsInstallment
                        ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-purple-600/20'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {bill.isPaid
                        ? 'Marcar como Não Pago'
                        : showAsInstallment
                        ? `Dar Baixa na Parcela (${bill.installmentCurrent}/${bill.installmentTotal})`
                        : 'Já Paguei'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
