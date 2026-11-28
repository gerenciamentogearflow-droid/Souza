import React, { useState } from 'react';
import { MarketPriorityItem, UserName } from '../../types';
import { saveMarketPriorities } from '../../utils/storage';
import { Check, Plus, Trash2, X } from 'lucide-react';

interface MarketPrioritiesProps {
  currentUser: UserName;
  priorities: MarketPriorityItem[];
  onUpdatePriorities: (newItems: MarketPriorityItem[]) => void;
  selectedMonth: string;
}

export const MarketPriorities: React.FC<MarketPrioritiesProps> = ({
  currentUser,
  priorities,
  onUpdatePriorities,
  selectedMonth,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Mercearia');
  const [quantity, setQuantity] = useState('');

  const monthItems = priorities.filter((p) => p.month === selectedMonth);
  const completedCount = monthItems.filter((p) => p.isCompleted).length;
  const progressPct = monthItems.length > 0 ? (completedCount / monthItems.length) * 100 : 0;

  const handleToggle = (id: string) => {
    const updated = priorities.map((p) => (p.id === id ? { ...p, isCompleted: !p.isCompleted } : p));
    saveMarketPriorities(updated);
    onUpdatePriorities(updated);
  };

  const handleDelete = (id: string) => {
    const updated = priorities.filter((p) => p.id !== id);
    saveMarketPriorities(updated);
    onUpdatePriorities(updated);
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newItem: MarketPriorityItem = {
      id: `prio-${Date.now()}`,
      name: name.trim(),
      category,
      quantity: quantity.trim() || undefined,
      isCompleted: false,
      addedBy: currentUser,
      month: selectedMonth,
      createdAt: Date.now(),
    };

    const updated = [newItem, ...priorities];
    saveMarketPriorities(updated);
    onUpdatePriorities(updated);

    setName('');
    setQuantity('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-4">
      {/* Progresso */}
      <section className="p-5 rounded-2xl bg-[#111726] border border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <span className="text-xs text-slate-400">Lista de compras do mês</span>
            <div className="text-xl font-bold text-white font-mono-nums mt-0.5">
              {completedCount} de {monthItems.length} comprados
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showAddForm ? 'Fechar' : 'Adicionar'}</span>
          </button>
        </div>

        <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-emerald-500 rounded-full transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </section>

      {/* Formulário */}
      {showAddForm && (
        <form
          onSubmit={handleAddItem}
          className="p-5 rounded-2xl bg-[#111726] border border-slate-700/80 space-y-3.5"
        >
          <div>
            <label className="block text-xs text-slate-400 mb-1.5">Item</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Arroz 5kg, Azeite, Frango"
              className="w-full min-h-[44px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Quantidade</label>
              <input
                type="text"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="Ex: 2 un, 3 kg"
                className="w-full min-h-[44px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Setor</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] bg-[#0a0d14] border border-slate-800 rounded-xl px-3 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="Mercearia">Mercearia</option>
                <option value="Açougue">Açougue e Frios</option>
                <option value="Hortifrúti">Hortifrúti</option>
                <option value="Laticínios">Laticínios</option>
                <option value="Limpeza">Limpeza</option>
                <option value="Higiene">Higiene</option>
                <option value="Bebidas">Bebidas</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm cursor-pointer"
          >
            Salvar item
          </button>
        </form>
      )}

      {/* Checklist */}
      {monthItems.length === 0 ? (
        <div className="p-8 text-center rounded-2xl bg-[#111726] border border-slate-800/80">
          <p className="text-sm font-semibold text-slate-200">Lista vazia neste mês</p>
          <p className="text-xs text-slate-500 mt-1">
            Toque em "Adicionar" para anotar o que precisa comprar.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111726] border border-slate-800/80 divide-y divide-slate-800/70 overflow-hidden">
          {monthItems.map((item) => (
            <div
              key={item.id}
              onClick={() => handleToggle(item.id)}
              className={`px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer select-none transition-colors hover:bg-slate-800/30 ${
                item.isCompleted ? 'opacity-65' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span
                  className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    item.isCompleted
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-[#0a0d14] border border-slate-700'
                  }`}
                >
                  {item.isCompleted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>

                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm font-medium truncate ${
                      item.isCompleted ? 'line-through text-slate-400' : 'text-white'
                    }`}
                  >
                    {item.name}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5 truncate">
                    {item.category}
                    {item.quantity ? ` · ${item.quantity}` : ''} · {item.addedBy}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete(item.id);
                }}
                aria-label="Excluir item"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-500 hover:text-rose-400 rounded-lg hover:bg-rose-500/10 cursor-pointer shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
