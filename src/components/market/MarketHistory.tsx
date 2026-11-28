import React, { useState } from 'react';
import { MarketTrip, UserName } from '../../types';
import { saveMarketTrips } from '../../utils/storage';
import { formatCurrency, formatDateBR, formatMonthName } from '../../utils/formatters';
import { Trash2, ChevronDown, ChevronUp } from 'lucide-react';

interface MarketHistoryProps {
  currentUser: UserName;
  marketTrips: MarketTrip[];
  onUpdateTrips: (newTrips: MarketTrip[]) => void;
  selectedMonth: string;
}

export const MarketHistory: React.FC<MarketHistoryProps> = ({
  marketTrips,
  onUpdateTrips,
  selectedMonth,
}) => {
  const [expandedTripId, setExpandedTripId] = useState<string | null>(null);

  const monthlyTotals: Record<string, number> = {};
  marketTrips.forEach((trip) => {
    const m = trip.month || trip.date.substring(0, 7);
    monthlyTotals[m] = (monthlyTotals[m] || 0) + trip.totalAmount;
  });

  const sortedMonths = Object.keys(monthlyTotals).sort();
  const maxMonthVal = Math.max(...Object.values(monthlyTotals), 1);

  const currentMonthTrips = marketTrips.filter(
    (t) => (t.month || t.date.substring(0, 7)) === selectedMonth
  );
  const totalCurrentMonth = currentMonthTrips.reduce((acc, t) => acc + t.totalAmount, 0);

  const handleDeleteTrip = (id: string) => {
    if (confirm('Deseja excluir esta compra do histórico de mercado?')) {
      const updated = marketTrips.filter((t) => t.id !== id);
      saveMarketTrips(updated);
      onUpdateTrips(updated);
    }
  };

  return (
    <div className="space-y-4">
      {/* Resumo do Mês */}
      <section className="p-5 rounded-2xl bg-[#111726] border border-slate-800/80">
        <span className="text-xs text-slate-400">Gasto em mercado neste mês</span>
        <div className="text-2xl sm:text-3xl font-bold text-white font-mono-nums mt-0.5">
          {formatCurrency(totalCurrentMonth)}
        </div>
        <p className="text-xs text-slate-500 mt-1">
          {currentMonthTrips.length} {currentMonthTrips.length === 1 ? 'compra registrada' : 'compras registradas'}
        </p>
      </section>

      {/* Comparativo Mensal */}
      {sortedMonths.length > 0 && (
        <section className="p-5 rounded-2xl bg-[#111726] border border-slate-800/80 space-y-3">
          <h3 className="text-sm font-semibold text-white">Comparativo mensal</h3>

          <div className="space-y-2.5">
            {sortedMonths.map((m) => {
              const amount = monthlyTotals[m] || 0;
              const barPct = (amount / maxMonthVal) * 100;
              const isSelected = m === selectedMonth;

              return (
                <div key={m} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={`font-medium capitalize ${
                        isSelected ? 'text-emerald-400' : 'text-slate-300'
                      }`}
                    >
                      {formatMonthName(m)}
                    </span>
                    <span className="font-mono-nums font-semibold text-white">
                      {formatCurrency(amount)}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isSelected ? 'bg-emerald-500' : 'bg-slate-600'
                      }`}
                      style={{ width: `${Math.max(barPct, 4)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Histórico de Compras */}
      {marketTrips.length === 0 ? (
        <div className="p-8 text-center rounded-2xl bg-[#111726] border border-slate-800/80">
          <p className="text-sm font-semibold text-slate-200">Nenhuma compra salva</p>
          <p className="text-xs text-slate-500 mt-1">
            Finalize uma compra na aba Carrinho para guardar o histórico aqui.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111726] border border-slate-800/80 divide-y divide-slate-800/70 overflow-hidden">
          {marketTrips.map((trip) => {
            const isExpanded = expandedTripId === trip.id;

            return (
              <div key={trip.id}>
                <button
                  type="button"
                  onClick={() => setExpandedTripId(isExpanded ? null : trip.id)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-800/30 transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">
                      {trip.supermarketName}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">
                      {formatDateBR(trip.date)} · {trip.items.length} itens
                      {trip.syncedToFinance ? ' · Lançado em Gastos' : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-bold text-emerald-400 font-mono-nums">
                      {formatCurrency(trip.totalAmount)}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-2 bg-[#0a0d14]/60 border-t border-slate-800/60 space-y-2">
                    <div className="divide-y divide-slate-800/60">
                      {trip.items.map((it, idx) => (
                        <div
                          key={idx}
                          className="py-1.5 flex items-center justify-between text-xs"
                        >
                          <span className="text-slate-300">
                            {it.name} <span className="text-slate-500">({it.quantity}x)</span>
                          </span>
                          <span className="font-mono-nums font-medium text-slate-200">
                            {formatCurrency(it.total)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => handleDeleteTrip(trip.id)}
                        className="text-xs text-rose-400 hover:text-rose-300 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Excluir compra</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
