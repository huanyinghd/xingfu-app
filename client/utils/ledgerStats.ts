import dayjs from 'dayjs';
import { emojiForCategory } from '@/utils/ledgerCategories';
import { LedgerRecord, LedgerRecordType } from '@/utils/storage';

/** 金额格式化：千分位 + 两位小数 */
export const formatMoney = (n: number): string => {
  const value = Math.round(n * 100) / 100;
  const parts = value.toFixed(2).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
};

export const monthKey = (d: dayjs.Dayjs | string): string => dayjs(d).format('YYYY-MM');

export interface PeriodSummary {
  income: number;
  expense: number;
  balance: number;
  count: number;
}

export const sumPeriod = (records: LedgerRecord[]): PeriodSummary => {
  let income = 0;
  let expense = 0;
  for (const r of records) {
    if (r.type === 'income') income += r.amount;
    else expense += r.amount;
  }
  return {
    income: Math.round(income * 100) / 100,
    expense: Math.round(expense * 100) / 100,
    balance: Math.round((income - expense) * 100) / 100,
    count: records.length,
  };
};

export const recordsInRange = (
  records: LedgerRecord[],
  start: string,
  end: string
): LedgerRecord[] => {
  const s = dayjs(start).startOf('day').valueOf();
  const e = dayjs(end).endOf('day').valueOf();
  return records.filter(r => {
    const t = dayjs(r.date).valueOf();
    return t >= s && t <= e;
  });
};

/** 最近 N 天区间（含今天）。startOffset 默认 6 → 最近7天 */
export const lastNDaysRange = (n: number): { start: string; end: string } => ({
  start: dayjs().subtract(n - 1, 'day').format('YYYY-MM-DD'),
  end: dayjs().format('YYYY-MM-DD'),
});

export const monthRange = (month: string): { start: string; end: string } => ({
  start: dayjs(`${month}-01`).startOf('month').format('YYYY-MM-DD'),
  end: dayjs(`${month}-01`).endOf('month').format('YYYY-MM-DD'),
});

/** 每日支出趋势（用于折线图） */
export const dailyExpenseTrend = (
  records: LedgerRecord[],
  start: string,
  end: string
): { label: string; value: number }[] => {
  const days: { label: string; value: number }[] = [];
  let cursor = dayjs(start);
  const endDay = dayjs(end);
  while (cursor.isBefore(endDay) || cursor.isSame(endDay, 'day')) {
    const d = cursor.format('YYYY-MM-DD');
    const sum = records
      .filter(r => r.type === 'expense' && r.date === d)
      .reduce((acc, r) => acc + r.amount, 0);
    days.push({ label: cursor.format('MM-DD'), value: Math.round(sum * 100) / 100 });
    cursor = cursor.add(1, 'day');
  }
  return days;
};

export interface CategorySlice {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  /** 分类 emoji（由 categoryId 反查，找不到时回退 📦） */
  emoji: string;
  value: number;
  percent: number;
}

/** 分类占比（value 降序） */
export const categoryBreakdown = (
  records: LedgerRecord[],
  type: LedgerRecordType
): CategorySlice[] => {
  const map = new Map<string, { name: string; color: string; icon: string; value: number }>();
  let total = 0;
  for (const r of records) {
    if (r.type !== type) continue;
    total += r.amount;
    const item = map.get(r.categoryId) || {
      name: r.categoryName,
      color: r.categoryColor,
      icon: r.categoryIcon,
      value: 0,
    };
    item.value += r.amount;
    map.set(r.categoryId, item);
  }
  return Array.from(map.entries())
    .map(([categoryId, v]) => ({
      categoryId,
      name: v.name,
      color: v.color,
      icon: v.icon,
      emoji: emojiForCategory(categoryId),
      value: Math.round(v.value * 100) / 100,
      percent: total > 0 ? Math.round((v.value / total) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.value - a.value);
};

/** 环比计算：本月 vs 上月 */
export interface MonthStats {
  month: string;
  income: number;
  expense: number;
  balance: number;
  budget: number;
  budgetUsedPct: number;
  budgetDiff: number;
  overBudget: boolean;
  prevMonth: string | null;
  prevIncome: number;
  prevExpense: number;
  incomeChangePct: number | null;
  expenseChangePct: number | null;
  dailyTrend: { label: string; value: number }[];
  categoryBreakdown: CategorySlice[];
  bigExpenses: { record: LedgerRecord; threshold: number }[];
  topExpense: LedgerRecord | null;
  avgPerSpendingDay: number;
  spendingDays: number;
  recordCount: number;
}

export const calcMonthStats = (
  records: LedgerRecord[],
  month: string,
  budget: number
): MonthStats => {
  const { start, end } = monthRange(month);
  const monthRecords = recordsInRange(records, start, end);
  const summary = sumPeriod(monthRecords);

  const prev = dayjs(`${month}-01`).subtract(1, 'month');
  const prevRange = monthRange(prev.format('YYYY-MM'));
  const prevRecords = recordsInRange(records, prevRange.start, prevRange.end);
  const prevSummary = sumPeriod(prevRecords);

  const incomeChangePct = prevSummary.income > 0
    ? Math.round(((summary.income - prevSummary.income) / prevSummary.income) * 1000) / 10
    : null;
  const expenseChangePct = prevSummary.expense > 0
    ? Math.round(((summary.expense - prevSummary.expense) / prevSummary.expense) * 1000) / 10
    : null;

  const spendingDays = new Set(
    monthRecords.filter(r => r.type === 'expense').map(r => r.date)
  ).size;
  const avgPerSpendingDay = spendingDays > 0 ? Math.round((summary.expense / spendingDays) * 100) / 100 : 0;

  const threshold = Math.max(200, Math.round(avgPerSpendingDay * 1.5));
  const expenseRecords = monthRecords.filter(r => r.type === 'expense').sort((a, b) => b.amount - a.amount);
  const bigExpenses = expenseRecords.filter(r => r.amount >= threshold).slice(0, 3);

  return {
    month,
    income: summary.income,
    expense: summary.expense,
    balance: summary.balance,
    budget,
    budgetUsedPct: budget > 0 ? Math.round((summary.expense / budget) * 1000) / 10 : 0,
    budgetDiff: Math.round((budget - summary.expense) * 100) / 100,
    overBudget: budget > 0 && summary.expense > budget,
    prevMonth: prev.format('YYYY-MM'),
    prevIncome: prevSummary.income,
    prevExpense: prevSummary.expense,
    incomeChangePct,
    expenseChangePct,
    dailyTrend: dailyExpenseTrend(records, start, end),
    categoryBreakdown: categoryBreakdown(monthRecords, 'expense'),
    bigExpenses: bigExpenses.map(r => ({ record: r, threshold })),
    topExpense: expenseRecords[0] || null,
    avgPerSpendingDay,
    spendingDays,
    recordCount: monthRecords.length,
  };
};

export interface QuarterStats {
  year: number;
  quarter: number;
  label: string;
  income: number;
  expense: number;
  balance: number;
  count: number;
  months: { month: string; label: string; income: number; expense: number; balance: number }[];
  categoryBreakdown: CategorySlice[];
}

export const calcQuarterStats = (records: LedgerRecord[], year: number, quarter: number): QuarterStats => {
  const startMonth = (quarter - 1) * 3 + 1;
  const start = dayjs(`${year}-${String(startMonth).padStart(2, '0')}-01`).startOf('month');
  const end = start.clone().add(2, 'month').endOf('month');

  const qRecords = recordsInRange(records, start.format('YYYY-MM-DD'), end.format('YYYY-MM-DD'));
  const summary = sumPeriod(qRecords);

  const months = [0, 1, 2].map(offset => {
    const m = start.clone().add(offset, 'month');
    const mRecords = recordsInRange(records, m.startOf('month').format('YYYY-MM-DD'), m.endOf('month').format('YYYY-MM-DD'));
    const mSum = sumPeriod(mRecords);
    return {
      month: m.format('YYYY-MM'),
      label: m.format('M月'),
      income: mSum.income,
      expense: mSum.expense,
      balance: mSum.balance,
    };
  });

  return {
    year,
    quarter,
    label: `Q${quarter}`,
    income: summary.income,
    expense: summary.expense,
    balance: summary.balance,
    count: qRecords.length,
    months,
    categoryBreakdown: categoryBreakdown(qRecords, 'expense'),
  };
};

export interface YearStats {
  year: number;
  income: number;
  expense: number;
  balance: number;
  recordCount: number;
  monthly: { month: string; label: string; income: number; expense: number; balance: number }[];
  categoryBreakdown: CategorySlice[];
  balanceTrend: { label: string; value: number }[];
  expenseTrend: { label: string; value: number }[];
  quarters: QuarterStats[];
}

export const calcYearStats = (records: LedgerRecord[], year: number): YearStats => {
  const start = dayjs(`${year}-01-01`).startOf('year');
  const end = dayjs(`${year}-12-31`).endOf('year');
  const yRecords = recordsInRange(records, start.format('YYYY-MM-DD'), end.format('YYYY-MM-DD'));
  const summary = sumPeriod(yRecords);

  const monthly = Array.from({ length: 12 }, (_, i) => {
    const m = start.clone().add(i, 'month');
    const mRecords = recordsInRange(records, m.startOf('month').format('YYYY-MM-DD'), m.endOf('month').format('YYYY-MM-DD'));
    const mSum = sumPeriod(mRecords);
    return {
      month: m.format('YYYY-MM'),
      label: `${i + 1}月`,
      income: mSum.income,
      expense: mSum.expense,
      balance: mSum.balance,
    };
  });

  return {
    year,
    income: summary.income,
    expense: summary.expense,
    balance: summary.balance,
    recordCount: yRecords.length,
    monthly,
    categoryBreakdown: categoryBreakdown(yRecords, 'expense'),
    balanceTrend: monthly.map(m => ({ label: m.label, value: m.balance })),
    expenseTrend: monthly.map(m => ({ label: m.label, value: m.expense })),
    quarters: [1, 2, 3, 4].map(q => calcQuarterStats(records, year, q)),
  };
};

/** 按天聚合（用于月度汇总页的每日明细） */
export interface DaySummary {
  date: string;
  label: string;
  income: number;
  expense: number;
  balance: number;
  records: LedgerRecord[];
}

export const dailySummaries = (records: LedgerRecord[], start: string, end: string): DaySummary[] => {
  let cursor = dayjs(start);
  const endDay = dayjs(end);
  const result: DaySummary[] = [];
  while (cursor.isBefore(endDay) || cursor.isSame(endDay, 'day')) {
    const d = cursor.format('YYYY-MM-DD');
    const dayRecords = records.filter(r => r.date === d);
    const s = sumPeriod(dayRecords);
    result.push({
      date: d,
      label: cursor.format('M月D日'),
      income: s.income,
      expense: s.expense,
      balance: s.balance,
      records: dayRecords.sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1)),
    });
    cursor = cursor.add(1, 'day');
  }
  return result.filter(d => d.records.length > 0);
};

/** 生成月度汇总文本（供复制/留存） */
export const buildMonthSummaryText = (
  stats: MonthStats,
  summaries: DaySummary[]
): string => {
  const lines: string[] = [
    `星海之岛记账 · ${dayjs(`${stats.month}-01`).format('YYYY年M月')}汇总`,
    '──────────────────',
    `收入：¥${formatMoney(stats.income)}`,
    `支出：¥${formatMoney(stats.expense)}`,
    `结余：¥${formatMoney(stats.balance)}`,
    `预算：¥${formatMoney(stats.budget)}（已用 ${stats.budgetUsedPct}%）`,
  ];
  if (stats.categoryBreakdown.length > 0) {
    lines.push('', '【分类支出占比】');
    stats.categoryBreakdown.slice(0, 5).forEach(c => {
      lines.push(`${c.name} ${formatMoney(c.value)} (${c.percent}%)`);
    });
  }
  lines.push('', '【每日明细】');
  for (const d of summaries) {
    lines.push(`${d.label} 支¥${formatMoney(d.expense)} 收¥${formatMoney(d.income)}`);
    d.records.forEach(r => {
      lines.push(
        `  ${r.type === 'income' ? '收' : '支'} ${r.categoryName} ¥${formatMoney(r.amount)}${r.note ? `（${r.note}）` : ''}`
      );
    });
  }
  lines.push('', '—— 由星海之岛自动生成');
  return lines.join('\n');
};