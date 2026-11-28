import React, { useState } from 'react';
import { CartLiveItem, Expense, MarketTrip, UserName } from '../../types';
import { saveExpenses, saveMarketTrips } from '../../utils/storage';
import { formatCurrency, getTodayDateStr } from '../../utils/formatters';
import {
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';

interface MarketCalculatorProps {
  currentUser: UserName;
  marketTrips: MarketTrip[];
  expenses: Expense[];
  onUpdateTrips: (newTrips: MarketTrip[]) => void;
  onUpdateExpenses: (newExpenses: Expense[]) => void;
  selectedMonth: string;
}

export const MarketCalculator: React.FC<MarketCalculatorProps> = ({
  currentUser,
  marketTrips,
  expenses,
  onUpdateTrips,
  onUpdateExpenses,
}) => {
  const [cartItems, setCartItems] = useState<CartLiveItem[]>([]);
  const [itemName, setItemName] = useState('');
  const [unitPriceStr, setUnitPriceStr] = useState('');
  const [quantityStr, setQuantityStr] = useState('1');

  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [marketName, setMarketName] = useState('');
  const [tripDate, setTripDate] = useState(getTodayDateStr());
  const [syncToFinance, setSyncToFinance] = useState(true);
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);

  const totalCartAmount = cartItems.reduce((acc, item) => acc + item.total, 0);

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPrice = parseFloat(unitPriceStr.replace(',', '.'));
    if (isNaN(cleanPrice) || cleanPrice <= 0) return;

    const parsedQty = parseInt(quantityStr, 10);
    const qty = !isNaN(parsedQty) && parsedQty > 0 ? parsedQty : 1;
    const finalName = itemName.trim() || `Item #${cartItems.length + 1}`;

    const newItem: CartLiveItem = {
      id: `cart-${Date.now()}`,
      name: finalName,
      quantity: qty,
      unitPrice: cleanPrice,
      total: cleanPrice * qty,
    };

    setCartItems([newItem, ...cartItems]);
    setItemName('');
    setUnitPriceStr('');
    setQuantityStr('1');
  };

  const handleRemoveItem = (id: string) => {
    setCartItems(cartItems.filter((i) => i.id !== id));
  };

  const handleClearCart = () => {
    if (cartItems.length === 0) return;
    if (confirm('Deseja limpar todos os itens do carrinho atual?')) {
      setCartItems([]);
    }
  };

  const handleFinalizeTrip = (e: React.FormEvent) => {
    e.preventDefault();
    if (cartItems.length === 0) return;

    const newTrip: MarketTrip = {
      id: `trip-${Date.now()}`,
      date: tripDate,
      month: tripDate.substring(0, 7),
      supermarketName: marketName.trim() || 'Supermercado',
      totalAmount: totalCartAmount,
      items: cartItems.map((c) => ({
        name: c.name,
        quantity: c.quantity,
        unitPrice: c.unitPrice,
        total: c.total,
      })),
      syncedToFinance: syncToFinance,
      createdAt: Date.now(),
    };

    const updatedTrips = [newTrip, ...marketTrips];
    saveMarketTrips(updatedTrips);
    onUpdateTrips(updatedTrips);

    if (syncToFinance) {
      const newExpense: Expense = {
        id: `exp-market-${Date.now()}`,
        description: `Compras de Mercado (${newTrip.supermarketName})`,
        amount: totalCartAmount,
        date: tripDate,
        userId: currentUser,
        category: 'Família',
        type: 'Variável',
        paymentMethod: 'Débito',
        createdAt: Date.now(),
      };
      const updatedExpenses = [newExpense, ...expenses];
      saveExpenses(updatedExpenses);
      onUpdateExpenses(updatedExpenses);
    }

    setCartItems([]);
    setShowCheckoutModal(false);
    setCheckoutSuccess(true);
    setTimeout(() => setCheckoutSuccess(false), 4000);
  };

  return (
    <div className="space-y-4">
      {/* Visor Limpo do Carrinho */}
      <section className="p-5 rounded-2xl bg-[#111726] border border-slate-800/80 text-center space-y-1.5">
        <span className="text-xs text-slate-400">Total no carrinho</span>
        <div className="text-4xl font-bold text-emerald-400 font-mono-nums tracking-tight">
          {formatCurrency(totalCartAmount)}
        </div>
        <div className="flex items-center justify-center gap-2 text-xs text-slate-400 pt-1">
          <span>
            {cartItems.length} {cartItems.length === 1 ? 'item' : 'itens'}
          </span>
          {cartItems.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={handleClearCart}
                className="text-slate-400 hover:text-rose-400 inline-flex items-center gap-1 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Limpar</span>
              </button>
            </>
          )}
        </div>
      </section>

      {checkoutSuccess && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>Compra salva no histórico de mercado!</span>
        </div>
      )}

      {/* Adicionar Item */}
      <form
        onSubmit={handleAddItem}
        className="p-5 rounded-2xl bg-[#111726] border border-slate-800/80 space-y-3"
      >
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Produto (opcional)</label>
          <input
            type="text"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder="Ex: Leite, Arroz, Sabonete"
            className="w-full min-h-[44px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Quantidade</label>
            <div className="flex items-center min-h-[44px] bg-[#0a0d14] border border-slate-800 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  const curr = parseInt(quantityStr, 10) || 1;
                  setQuantityStr(String(Math.max(1, curr - 1)));
                }}
                aria-label="Diminuir quantidade"
                className="w-11 h-11 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={quantityStr}
                onChange={(e) => setQuantityStr(e.target.value.replace(/[^0-9]/g, ''))}
                className="w-full text-center bg-transparent text-sm font-semibold text-white font-mono-nums focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const curr = parseInt(quantityStr, 10) || 0;
                  setQuantityStr(String(curr + 1));
                }}
                aria-label="Aumentar quantidade"
                className="w-11 h-11 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Preço unitário (R$)</label>
            <input
              type="number"
              step="0.01"
              value={unitPriceStr}
              onChange={(e) => setUnitPriceStr(e.target.value)}
              placeholder="0,00"
              className="w-full min-h-[44px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 text-sm text-white font-semibold font-mono-nums placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              required
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Adicionar ao carrinho</span>
        </button>
      </form>

      {/* Itens no Carrinho */}
      {cartItems.length > 0 && (
        <section className="rounded-2xl bg-[#111726] border border-slate-800/80 divide-y divide-slate-800/70 overflow-hidden">
          {cartItems.map((item) => (
            <div
              key={item.id}
              className="px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-white truncate">{item.name}</p>
                <p className="text-xs text-slate-400 mt-0.5 font-mono-nums">
                  {item.quantity}x {formatCurrency(item.unitPrice)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-sm font-semibold text-emerald-400 font-mono-nums">
                  {formatCurrency(item.total)}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveItem(item.id)}
                  aria-label="Remover item"
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 hover:text-rose-400 rounded-lg hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Finalizar Compra */}
      {cartItems.length > 0 && (
        <button
          type="button"
          onClick={() => setShowCheckoutModal(true)}
          className="w-full min-h-[48px] rounded-xl bg-slate-100 hover:bg-white text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Finalizar compra ({formatCurrency(totalCartAmount)})</span>
        </button>
      )}

      {/* Modal de Finalização */}
      {showCheckoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <form
            onSubmit={handleFinalizeTrip}
            className="bg-[#111726] border border-slate-800 rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Salvar compra</h3>
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
            </div>

            <div className="py-2 border-y border-slate-800/80 flex items-center justify-between">
              <span className="text-xs text-slate-400">Total ({cartItems.length} itens)</span>
              <span className="text-lg font-bold text-emerald-400 font-mono-nums">
                {formatCurrency(totalCartAmount)}
              </span>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Supermercado</label>
              <input
                type="text"
                value={marketName}
                onChange={(e) => setMarketName(e.target.value)}
                placeholder="Ex: Carrefour, Atacadão, Assaí"
                className="w-full min-h-[44px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Data</label>
              <input
                type="date"
                value={tripDate}
                onChange={(e) => setTripDate(e.target.value)}
                className="w-full min-h-[44px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                required
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={syncToFinance}
                onChange={(e) => setSyncToFinance(e.target.checked)}
                className="w-4 h-4 rounded border-slate-700 text-emerald-500 focus:ring-0"
              />
              <span>Lançar automaticamente em Gastos da Família</span>
            </label>

            <button
              type="submit"
              className="w-full min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm cursor-pointer"
            >
              Confirmar e salvar
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
