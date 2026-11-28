import React, { useState, useRef, useEffect } from 'react';
import { Income, UserName } from '../../types';
import { filterIncomesByPrivacy, saveIncomes } from '../../utils/storage';
import { formatCurrency, formatDateBR, formatMonthName, getTodayDateStr } from '../../utils/formatters';
import { ReceiptModal } from '../ReceiptModal';
import {
  Plus,
  Camera,
  Trash2,
  FileImage,
  CheckCircle2,
  Calendar,
  X,
} from 'lucide-react';

interface IncomeManagerProps {
  currentUser: UserName;
  incomes: Income[];
  onUpdateIncomes: (newIncomes: Income[]) => void;
  selectedMonth: string;
  onSelectMonth?: (month: string) => void;
  openAddSignal?: number;
}

export const IncomeManager: React.FC<IncomeManagerProps> = ({
  currentUser,
  incomes,
  onUpdateIncomes,
  selectedMonth,
  onSelectMonth,
  openAddSignal = 0,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [description, setDescription] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [date, setDate] = useState(getTodayDateStr());
  const [category, setCategory] = useState('Salário');
  const [receiptImage, setReceiptImage] = useState<string | undefined>(undefined);
  const [selectedReceipt, setSelectedReceipt] = useState<Income | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (openAddSignal > 0) {
      setShowAddForm(true);
    }
  }, [openAddSignal]);

  // Regra de privacidade preservada
  const visibleIncomes = filterIncomesByPrivacy(incomes, currentUser);
  const monthIncomes = visibleIncomes.filter((inc) => inc.date.startsWith(selectedMonth));
  const totalVisibleMonth = monthIncomes.reduce((acc, item) => acc + item.amount, 0);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const maxDim = 1200;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        let quality = 0.75;
        let compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        while (compressedDataUrl.length > 750000 && quality > 0.25) {
          quality = Number((quality - 0.15).toFixed(2));
          compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        if (compressedDataUrl.length > 750000) {
          const smallerCanvas = document.createElement('canvas');
          smallerCanvas.width = Math.round(width * 0.6);
          smallerCanvas.height = Math.round(height * 0.6);
          smallerCanvas.getContext('2d')?.drawImage(img, 0, 0, smallerCanvas.width, smallerCanvas.height);
          compressedDataUrl = smallerCanvas.toDataURL('image/jpeg', 0.6);
        }

        setReceiptImage(compressedDataUrl);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleAddIncome = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAmount = parseFloat(amountStr.replace(',', '.'));
    if (isNaN(cleanAmount) || cleanAmount <= 0) return;

    const newIncome: Income = {
      id: `inc-${Date.now()}`,
      description: description.trim() || 'Recebimento',
      amount: cleanAmount,
      date,
      userId: currentUser,
      category,
      receiptImage,
      createdAt: Date.now(),
    };

    const updated = [newIncome, ...incomes];
    saveIncomes(updated);
    onUpdateIncomes(updated);

    const createdMonth = date.substring(0, 7);
    if (onSelectMonth && createdMonth && createdMonth !== selectedMonth && /^\d{4}-\d{2}$/.test(createdMonth)) {
      onSelectMonth(createdMonth);
    }

    setDescription('');
    setAmountStr('');
    setReceiptImage(undefined);
    setShowAddForm(false);
  };

  const handleDelete = (id: string) => {
    const updated = incomes.filter((i) => i.id !== id);
    saveIncomes(updated);
    onUpdateIncomes(updated);
    setConfirmDeleteId(null);
  };

  return (
    <div className="space-y-4">
      {/* Resumo + Botão */}
      <section className="p-5 rounded-2xl bg-[#111726] border border-slate-800/80 flex items-center justify-between gap-4">
        <div>
          <span className="text-xs text-slate-400">Recebido no mês</span>
          <div className="text-2xl sm:text-3xl font-bold text-emerald-400 font-mono-nums mt-0.5">
            {formatCurrency(totalVisibleMonth)}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {monthIncomes.length} {monthIncomes.length === 1 ? 'lançamento' : 'lançamentos'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showAddForm ? 'Fechar' : 'Nova renda'}</span>
        </button>
      </section>

      {/* Formulário */}
      {showAddForm && (
        <form
          onSubmit={handleAddIncome}
          className="p-5 rounded-2xl bg-[#111726] border border-slate-700/80 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Novo recebimento ({currentUser})</h2>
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
              placeholder="Ex: Salário, Freelance, Venda"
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

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Tipo de renda</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[44px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 text-sm text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="Salário">Salário Mensal</option>
              <option value="Freelance">Freelance / Consultoria</option>
              <option value="Atendimentos">Atendimentos / Vendas</option>
              <option value="Investimentos">Rendimento de Investimentos</option>
              <option value="Outros">Outros Ganhos</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Comprovante (opcional)</label>
            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              onChange={handleImageChange}
              className="hidden"
            />

            {receiptImage ? (
              <div className="rounded-xl border border-slate-800 bg-[#0a0d14] p-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src={receiptImage}
                    alt="Preview comprovante"
                    className="w-11 h-11 object-cover rounded-lg border border-slate-700"
                  />
                  <span className="text-xs font-medium text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Comprovante anexado
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiptImage(undefined)}
                  aria-label="Remover comprovante"
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center text-rose-400 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[44px] px-4 rounded-xl border border-dashed border-slate-700 hover:border-slate-500 bg-[#0a0d14] text-slate-300 text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Camera className="w-4 h-4 text-slate-400" />
                <span>Anexar foto do comprovante</span>
              </button>
            )}
          </div>

          <button
            type="submit"
            className="w-full min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
          >
            Salvar recebimento
          </button>
        </form>
      )}

      {/* Lista de Recebimentos */}
      {monthIncomes.length === 0 ? (
        <div className="p-6 text-center rounded-2xl bg-[#111726] border border-slate-800/80 space-y-3">
          <div>
            <p className="text-sm font-semibold text-slate-200">Nenhum recebimento neste mês</p>
            <p className="text-xs text-slate-500 mt-1">
              {visibleIncomes.length > monthIncomes.length
                ? `Existem ${visibleIncomes.length - monthIncomes.length} recebimento(s) em outros meses.`
                : 'Toque em "Nova renda" para registrar entradas.'}
            </p>
          </div>
          {onSelectMonth && visibleIncomes.length > monthIncomes.length && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {Array.from(
                new Set(
                  visibleIncomes
                    .map((i) => i.date?.substring(0, 7))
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
          {monthIncomes.map((inc) => (
            <div
              key={inc.id}
              className="px-4 py-3.5 flex items-center justify-between gap-3"
            >
              {confirmDeleteId === inc.id ? (
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="text-xs text-rose-300 truncate">
                    Apagar receita "{inc.description}"?
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(inc.id)}
                      className="min-h-[36px] px-3 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 text-xs font-semibold cursor-pointer"
                    >
                      Apagar
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">{inc.description}</p>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">
                      {formatDateBR(inc.date)} · {inc.userId} · {inc.category || 'Renda'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-bold text-emerald-400 font-mono-nums mr-1">
                      +{formatCurrency(inc.amount)}
                    </span>

                    {inc.receiptImage && (
                      <button
                        type="button"
                        onClick={() => setSelectedReceipt(inc)}
                        title="Ver comprovante"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <FileImage className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(inc.id)}
                      aria-label="Apagar receita"
                      title="Apagar receita"
                      className="min-h-[36px] px-2.5 flex items-center gap-1 rounded-lg text-rose-400 hover:bg-rose-500/10 text-xs font-medium transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Apagar</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      <ReceiptModal income={selectedReceipt} onClose={() => setSelectedReceipt(null)} />
    </div>
  );
};
