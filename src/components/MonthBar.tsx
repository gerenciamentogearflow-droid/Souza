import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  formatMonthName,
  getNextMonthStr,
  getPreviousMonthStr,
} from '../utils/formatters';

interface MonthBarProps {
  title: string;
  subtitle?: string;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
}

export const MonthBar: React.FC<MonthBarProps> = ({
  title,
  subtitle,
  selectedMonth,
  onSelectMonth,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight text-white truncate">
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs text-slate-400 mt-0.5 truncate">{subtitle}</p>
        )}
      </div>

      <div className="flex items-center bg-[#111726] border border-slate-800/90 rounded-xl p-0.5 shrink-0">
        <button
          type="button"
          onClick={() => onSelectMonth(getPreviousMonthStr(selectedMonth))}
          aria-label="Mês anterior"
          className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-white rounded-lg hover:bg-slate-800/70 transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <span className="px-2.5 text-xs font-semibold text-slate-100 capitalize whitespace-nowrap min-w-[120px] text-center">
          {formatMonthName(selectedMonth)}
        </span>

        <button
          type="button"
          onClick={() => onSelectMonth(getNextMonthStr(selectedMonth))}
          aria-label="Próximo mês"
          className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-white rounded-lg hover:bg-slate-800/70 transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
