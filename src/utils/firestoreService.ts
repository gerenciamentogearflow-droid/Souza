import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  Unsubscribe,
  getDocs,
  getDocsFromServer,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  Bill,
  Expense,
  ExpenseCategory,
  ExpenseType,
  Income,
  MarketPriorityItem,
  MarketTrip,
  PaymentMethod,
  UserName,
} from '../types';
import {
  getBills,
  getExpenses,
  getIncomes,
  getMarketPriorities,
  getMarketTrips,
  saveBills,
  saveExpenses,
  saveIncomes,
  saveMarketPriorities,
  saveMarketTrips,
} from './storage';

const FAMILY_ID = 'souza';
const KNOWN_SYNCED_IDS_KEY = 'souza_known_synced_ids_v1';
const BATCH_LIMIT = 400;

export interface SnapshotSyncMeta {
  fromCache: boolean;
  hasPendingWrites: boolean;
}

type CollectionKey = 'incomes' | 'expenses' | 'bills' | 'marketPriorities' | 'marketTrips';
type KnownSyncedMap = Record<CollectionKey, string[]>;

const EMPTY_KNOWN_MAP: KnownSyncedMap = {
  incomes: [],
  expenses: [],
  bills: [],
  marketPriorities: [],
  marketTrips: [],
};

function readKnownSyncedIds(): KnownSyncedMap {
  try {
    const raw = localStorage.getItem(KNOWN_SYNCED_IDS_KEY);
    if (!raw) return { ...EMPTY_KNOWN_MAP };
    const parsed = JSON.parse(raw) as Partial<KnownSyncedMap>;
    return {
      incomes: Array.isArray(parsed.incomes) ? parsed.incomes : [],
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      bills: Array.isArray(parsed.bills) ? parsed.bills : [],
      marketPriorities: Array.isArray(parsed.marketPriorities) ? parsed.marketPriorities : [],
      marketTrips: Array.isArray(parsed.marketTrips) ? parsed.marketTrips : [],
    };
  } catch {
    return { ...EMPTY_KNOWN_MAP };
  }
}

export function markIdsSynced(col: CollectionKey, ids: string[]): void {
  try {
    const map = readKnownSyncedIds();
    const merged = Array.from(new Set([...map[col], ...ids]));
    map[col] = merged;
    localStorage.setItem(KNOWN_SYNCED_IDS_KEY, JSON.stringify(map));
  } catch {
    // Ignora erro de quota no localStorage
  }
}

export function clearKnownSyncedIds(): void {
  try {
    localStorage.removeItem(KNOWN_SYNCED_IDS_KEY);
  } catch {
    // Ignora erro de storage
  }
}

// ==========================================
// Sanitização rigorosa alinhada com firebase-blueprint.json e firestore.rules
// Garante que nenhum documento seja rejeitado silenciosamente por tamanho ou tipo.
// ==========================================
function sanitizeId(rawId: unknown, prefix: string): string {
  const str = typeof rawId === 'string' ? rawId.trim() : '';
  const cleaned = str.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  if (cleaned.length > 0) return cleaned;
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function clampStr(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val.trim() : fallback;
  return str.slice(0, maxLen);
}

function safeNonNegativeNumber(val: unknown, fallback = 0): number {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return fallback;
  return num;
}

function safeUserName(val: unknown): UserName {
  return val === 'Naiely' ? 'Naiely' : 'Mafran';
}

function safeCategory(val: unknown): ExpenseCategory {
  return val === 'Individual' ? 'Individual' : 'Família';
}

function safeExpenseType(val: unknown): ExpenseType {
  return val === 'Fixo' ? 'Fixo' : 'Variável';
}

function safePaymentMethod(val: unknown): PaymentMethod {
  if (val === 'Dinheiro' || val === 'Débito' || val === 'Crédito' || val === 'Pix') {
    return val;
  }
  return 'Pix';
}

function safeDateStr(val: unknown): string {
  const str = clampStr(val, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function safeMonthStr(val: unknown, fallbackDate?: string): string {
  const str = clampStr(val, 7);
  if (/^\d{4}-\d{2}$/.test(str)) return str;
  if (fallbackDate && fallbackDate.length >= 7) return fallbackDate.slice(0, 7);
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function safeCreatedAt(val: unknown): number {
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? num : Date.now();
}

function buildIncomePayload(income: Income): Record<string, unknown> & { id: string } {
  const id = sanitizeId(income.id, 'inc');
  const receipt =
    typeof income.receiptImage === 'string' && income.receiptImage.length <= 800000
      ? income.receiptImage
      : undefined;

  return {
    id,
    description: clampStr(income.description, 200, 'Recebimento'),
    amount: safeNonNegativeNumber(income.amount, 0),
    date: safeDateStr(income.date),
    userId: safeUserName(income.userId),
    createdAt: safeCreatedAt(income.createdAt),
    familyId: FAMILY_ID,
    ...(income.category ? { category: clampStr(income.category, 60) } : {}),
    ...(receipt ? { receiptImage: receipt } : {}),
    ...(income.ownerUid ? { ownerUid: clampStr(income.ownerUid, 128) } : {}),
  };
}

function buildExpensePayload(expense: Expense): Record<string, unknown> & { id: string } {
  const id = sanitizeId(expense.id, 'exp');
  const parsedDueDay =
    expense.dueDay !== undefined ? Math.min(31, Math.max(1, Math.round(Number(expense.dueDay) || 10))) : undefined;
  const barcode = expense.barcodeOrPix ? clampStr(expense.barcodeOrPix, 1000) : '';

  return {
    id,
    description: clampStr(expense.description, 200, 'Despesa'),
    amount: safeNonNegativeNumber(expense.amount, 0),
    date: safeDateStr(expense.date),
    userId: safeUserName(expense.userId),
    category: safeCategory(expense.category),
    type: safeExpenseType(expense.type),
    paymentMethod: safePaymentMethod(expense.paymentMethod),
    createdAt: safeCreatedAt(expense.createdAt),
    familyId: FAMILY_ID,
    ...(parsedDueDay !== undefined ? { dueDay: parsedDueDay } : {}),
    ...(expense.durationMonths !== undefined
      ? { durationMonths: clampStr(String(expense.durationMonths), 20) }
      : {}),
    ...(expense.fixedEndDate ? { fixedEndDate: clampStr(expense.fixedEndDate, 10) } : {}),
    ...(barcode ? { barcodeOrPix: barcode } : {}),
    ...(expense.isNextMonthInvoice !== undefined
      ? { isNextMonthInvoice: Boolean(expense.isNextMonthInvoice) }
      : {}),
    ...(expense.ownerUid ? { ownerUid: clampStr(expense.ownerUid, 128) } : {}),
  };
}

function buildBillPayload(bill: Bill): Record<string, unknown> & { id: string } {
  const id = sanitizeId(bill.id, 'bill');
  const barcode = bill.barcodeOrPix ? clampStr(bill.barcodeOrPix, 1000) : '';

  return {
    id,
    name: clampStr(bill.name, 200, 'Conta'),
    amount: safeNonNegativeNumber(bill.amount, 0),
    dueDate: safeDateStr(bill.dueDate),
    isPaid: Boolean(bill.isPaid),
    category: safeCategory(bill.category),
    familyId: FAMILY_ID,
    createdAt: safeCreatedAt(bill.createdAt),
    ...(bill.paidAt ? { paidAt: clampStr(bill.paidAt, 30) } : {}),
    ...(bill.userId ? { userId: safeUserName(bill.userId) } : {}),
    ...(barcode ? { barcodeOrPix: barcode } : {}),
    ...(bill.isInstallment !== undefined ? { isInstallment: Boolean(bill.isInstallment) } : {}),
    ...(bill.installmentCurrent !== undefined
      ? { installmentCurrent: safeNonNegativeNumber(bill.installmentCurrent, 1) }
      : {}),
    ...(bill.installmentTotal !== undefined
      ? { installmentTotal: safeNonNegativeNumber(bill.installmentTotal, 1) }
      : {}),
    ...(bill.installmentAmount !== undefined
      ? { installmentAmount: safeNonNegativeNumber(bill.installmentAmount, 0) }
      : {}),
    ...(bill.originalInstallmentId
      ? { originalInstallmentId: clampStr(bill.originalInstallmentId, 128) }
      : {}),
    ...(bill.ownerUid ? { ownerUid: clampStr(bill.ownerUid, 128) } : {}),
  };
}

function buildPriorityPayload(item: MarketPriorityItem): Record<string, unknown> & { id: string } {
  const id = sanitizeId(item.id, 'prio');
  const qty = item.quantity ? clampStr(item.quantity, 60) : '';

  return {
    id,
    name: clampStr(item.name, 200, 'Item'),
    category: clampStr(item.category, 60, 'Mercearia'),
    isCompleted: Boolean(item.isCompleted),
    addedBy: safeUserName(item.addedBy),
    month: safeMonthStr(item.month),
    familyId: FAMILY_ID,
    createdAt: safeCreatedAt(item.createdAt),
    ...(qty ? { quantity: qty } : {}),
    ...(item.estimatedPrice !== undefined
      ? { estimatedPrice: safeNonNegativeNumber(item.estimatedPrice, 0) }
      : {}),
    ...(item.ownerUid ? { ownerUid: clampStr(item.ownerUid, 128) } : {}),
  };
}

function buildTripPayload(trip: MarketTrip): Record<string, unknown> & { id: string } {
  const id = sanitizeId(trip.id, 'trip');
  const safeDate = safeDateStr(trip.date);
  const safeItems = Array.isArray(trip.items)
    ? trip.items.slice(0, 200).map((it) => ({
        name: clampStr(it?.name, 200, 'Item'),
        quantity: safeNonNegativeNumber(it?.quantity, 1),
        unitPrice: safeNonNegativeNumber(it?.unitPrice, 0),
        total: safeNonNegativeNumber(it?.total, 0),
      }))
    : [];
  const notes = trip.notes ? clampStr(trip.notes, 1000) : '';

  return {
    id,
    date: safeDate,
    month: safeMonthStr(trip.month, safeDate),
    supermarketName: clampStr(trip.supermarketName, 200, 'Supermercado'),
    totalAmount: safeNonNegativeNumber(trip.totalAmount, 0),
    items: safeItems,
    createdAt: safeCreatedAt(trip.createdAt),
    familyId: FAMILY_ID,
    ...(notes ? { notes } : {}),
    ...(trip.syncedToFinance !== undefined
      ? { syncedToFinance: Boolean(trip.syncedToFinance) }
      : {}),
    ...(trip.ownerUid ? { ownerUid: clampStr(trip.ownerUid, 128) } : {}),
  };
}

// ==========================================
// Helper de escrita atômica em lote (chunked writeBatch)
// ==========================================
interface BatchOp {
  type: 'set' | 'delete';
  col: CollectionKey;
  id: string;
  payload?: Record<string, unknown>;
}

async function commitBatchOps(ops: BatchOp[]): Promise<void> {
  if (ops.length === 0) return;

  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const chunk = ops.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(db);
    for (const op of chunk) {
      const ref = doc(db, op.col, op.id);
      if (op.type === 'set' && op.payload) {
        batch.set(ref, op.payload);
      } else if (op.type === 'delete') {
        batch.delete(ref);
      }
    }
    const firstOp = chunk[0];
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(
        error,
        firstOp.type === 'delete' ? OperationType.DELETE : OperationType.WRITE,
        `${firstOp.col}/${firstOp.id}`
      );
    }
  }
}

// ==========================================
// Incomes Firestore Operations
// ==========================================
export async function saveIncomeDoc(income: Income): Promise<void> {
  const payload = buildIncomePayload(income);
  const path = `incomes/${payload.id}`;
  try {
    await setDoc(doc(db, 'incomes', payload.id), payload);
    markIdsSynced('incomes', [payload.id]);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteIncomeDoc(incomeId: string): Promise<void> {
  const id = sanitizeId(incomeId, 'inc');
  const path = `incomes/${id}`;
  try {
    await deleteDoc(doc(db, 'incomes', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function mapIncomeDoc(data: Record<string, any>): Income {
  return {
    id: data.id,
    description: data.description,
    amount: Number(data.amount),
    date: data.date,
    userId: data.userId,
    category: data.category,
    receiptImage: data.receiptImage,
    createdAt: data.createdAt,
    ownerUid: data.ownerUid,
  };
}

export function subscribeIncomes(
  onUpdate: (incomes: Income[], meta: SnapshotSyncMeta) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'incomes';
  const q = query(collection(db, path));

  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const items: Income[] = [];
      snapshot.forEach((docSnap) => {
        items.push(mapIncomeDoc(docSnap.data()));
      });
      items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      const meta: SnapshotSyncMeta = {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      };
      if (!meta.fromCache && !meta.hasPendingWrites) {
        markIdsSynced('incomes', items.map((i) => i.id));
      }
      onUpdate(items, meta);
      saveIncomes(items);
    },
    (error) => {
      console.warn('Incomes onSnapshot error:', error);
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

// ==========================================
// Expenses Firestore Operations
// ==========================================
export async function saveExpenseDoc(expense: Expense): Promise<void> {
  const payload = buildExpensePayload(expense);
  const path = `expenses/${payload.id}`;
  try {
    await setDoc(doc(db, 'expenses', payload.id), payload);
    markIdsSynced('expenses', [payload.id]);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveExpensesBatch(expensesList: Expense[]): Promise<void> {
  const ops: BatchOp[] = expensesList.map((exp) => {
    const payload = buildExpensePayload(exp);
    return { type: 'set', col: 'expenses', id: payload.id, payload };
  });
  await commitBatchOps(ops);
  markIdsSynced('expenses', ops.map((o) => o.id));
}

export async function deleteExpenseDoc(expenseId: string): Promise<void> {
  const id = sanitizeId(expenseId, 'exp');
  const path = `expenses/${id}`;
  try {
    await deleteDoc(doc(db, 'expenses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function mapExpenseDoc(data: Record<string, any>): Expense {
  return {
    id: data.id,
    description: data.description,
    amount: Number(data.amount),
    date: data.date,
    userId: data.userId,
    category: data.category,
    type: data.type,
    paymentMethod: data.paymentMethod,
    dueDay: data.dueDay,
    durationMonths:
      data.durationMonths === 'indefinite'
        ? 'indefinite'
        : data.durationMonths
        ? Number(data.durationMonths)
        : undefined,
    fixedEndDate: data.fixedEndDate,
    barcodeOrPix: data.barcodeOrPix,
    isNextMonthInvoice: data.isNextMonthInvoice,
    createdAt: data.createdAt,
    ownerUid: data.ownerUid,
  };
}

export function subscribeExpenses(
  onUpdate: (expenses: Expense[], meta: SnapshotSyncMeta) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'expenses';
  const q = query(collection(db, path));

  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const items: Expense[] = [];
      snapshot.forEach((docSnap) => {
        items.push(mapExpenseDoc(docSnap.data()));
      });
      items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      const meta: SnapshotSyncMeta = {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      };
      if (!meta.fromCache && !meta.hasPendingWrites) {
        markIdsSynced('expenses', items.map((i) => i.id));
      }
      onUpdate(items, meta);
      saveExpenses(items);
    },
    (error) => {
      console.warn('Expenses onSnapshot error:', error);
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

// ==========================================
// Bills Firestore Operations
// ==========================================
export async function saveBillDoc(bill: Bill): Promise<void> {
  const payload = buildBillPayload(bill);
  const path = `bills/${payload.id}`;
  try {
    await setDoc(doc(db, 'bills', payload.id), payload);
    markIdsSynced('bills', [payload.id]);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveBillsBatch(billsList: Bill[]): Promise<void> {
  const ops: BatchOp[] = billsList.map((b) => {
    const payload = buildBillPayload(b);
    return { type: 'set', col: 'bills', id: payload.id, payload };
  });
  await commitBatchOps(ops);
  markIdsSynced('bills', ops.map((o) => o.id));
}

export async function deleteBillDoc(billId: string): Promise<void> {
  const id = sanitizeId(billId, 'bill');
  const path = `bills/${id}`;
  try {
    await deleteDoc(doc(db, 'bills', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function mapBillDoc(data: Record<string, any>): Bill {
  return {
    id: data.id,
    name: data.name,
    amount: Number(data.amount),
    dueDate: data.dueDate,
    barcodeOrPix: data.barcodeOrPix,
    isPaid: Boolean(data.isPaid),
    paidAt: data.paidAt,
    category: data.category,
    userId: data.userId,
    isInstallment: data.isInstallment,
    installmentCurrent: data.installmentCurrent,
    installmentTotal: data.installmentTotal,
    installmentAmount: data.installmentAmount,
    originalInstallmentId: data.originalInstallmentId,
    createdAt: data.createdAt,
    ownerUid: data.ownerUid,
  };
}

export function subscribeBills(
  onUpdate: (bills: Bill[], meta: SnapshotSyncMeta) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'bills';
  const q = query(collection(db, path));

  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const items: Bill[] = [];
      snapshot.forEach((docSnap) => {
        items.push(mapBillDoc(docSnap.data()));
      });
      items.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
      const meta: SnapshotSyncMeta = {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      };
      if (!meta.fromCache && !meta.hasPendingWrites) {
        markIdsSynced('bills', items.map((i) => i.id));
      }
      onUpdate(items, meta);
      saveBills(items);
    },
    (error) => {
      console.warn('Bills onSnapshot error:', error);
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

// ==========================================
// Market Priorities Firestore Operations
// ==========================================
export async function savePriorityDoc(item: MarketPriorityItem): Promise<void> {
  const payload = buildPriorityPayload(item);
  const path = `marketPriorities/${payload.id}`;
  try {
    await setDoc(doc(db, 'marketPriorities', payload.id), payload);
    markIdsSynced('marketPriorities', [payload.id]);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePriorityDoc(itemId: string): Promise<void> {
  const id = sanitizeId(itemId, 'prio');
  const path = `marketPriorities/${id}`;
  try {
    await deleteDoc(doc(db, 'marketPriorities', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function mapPriorityDoc(data: Record<string, any>): MarketPriorityItem {
  return {
    id: data.id,
    name: data.name,
    category: data.category,
    quantity: data.quantity,
    isCompleted: Boolean(data.isCompleted),
    estimatedPrice: data.estimatedPrice !== undefined ? Number(data.estimatedPrice) : undefined,
    addedBy: data.addedBy,
    month: data.month,
    createdAt: data.createdAt,
    ownerUid: data.ownerUid,
  };
}

export function subscribeMarketPriorities(
  onUpdate: (items: MarketPriorityItem[], meta: SnapshotSyncMeta) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'marketPriorities';
  const q = query(collection(db, path));

  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const items: MarketPriorityItem[] = [];
      snapshot.forEach((docSnap) => {
        items.push(mapPriorityDoc(docSnap.data()));
      });
      const meta: SnapshotSyncMeta = {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      };
      if (!meta.fromCache && !meta.hasPendingWrites) {
        markIdsSynced('marketPriorities', items.map((i) => i.id));
      }
      onUpdate(items, meta);
      saveMarketPriorities(items);
    },
    (error) => {
      console.warn('Priorities onSnapshot error:', error);
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

// ==========================================
// Market Trips Firestore Operations
// ==========================================
export async function saveTripDoc(trip: MarketTrip): Promise<void> {
  const payload = buildTripPayload(trip);
  const path = `marketTrips/${payload.id}`;
  try {
    await setDoc(doc(db, 'marketTrips', payload.id), payload);
    markIdsSynced('marketTrips', [payload.id]);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTripDoc(tripId: string): Promise<void> {
  const id = sanitizeId(tripId, 'trip');
  const path = `marketTrips/${id}`;
  try {
    await deleteDoc(doc(db, 'marketTrips', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function mapTripDoc(data: Record<string, any>): MarketTrip {
  return {
    id: data.id,
    date: data.date,
    month: data.month,
    supermarketName: data.supermarketName,
    totalAmount: Number(data.totalAmount),
    items: data.items || [],
    notes: data.notes,
    syncedToFinance: data.syncedToFinance,
    createdAt: data.createdAt,
    ownerUid: data.ownerUid,
  };
}

export function subscribeMarketTrips(
  onUpdate: (trips: MarketTrip[], meta: SnapshotSyncMeta) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'marketTrips';
  const q = query(collection(db, path));

  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snapshot) => {
      const items: MarketTrip[] = [];
      snapshot.forEach((docSnap) => {
        items.push(mapTripDoc(docSnap.data()));
      });
      items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      const meta: SnapshotSyncMeta = {
        fromCache: snapshot.metadata.fromCache,
        hasPendingWrites: snapshot.metadata.hasPendingWrites,
      };
      if (!meta.fromCache && !meta.hasPendingWrites) {
        markIdsSynced('marketTrips', items.map((i) => i.id));
      }
      onUpdate(items, meta);
      saveMarketTrips(items);
    },
    (error) => {
      console.warn('Trips onSnapshot error:', error);
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

// ==========================================
// Limpar todas as contas e registros da nuvem (Firestore) em lote atômico
// ==========================================
export async function clearAllFirestoreDocs(): Promise<void> {
  const collections: CollectionKey[] = [
    'expenses',
    'bills',
    'incomes',
    'marketPriorities',
    'marketTrips',
  ];
  const ops: BatchOp[] = [];
  for (const colName of collections) {
    try {
      const snap = await getDocs(collection(db, colName));
      snap.docs.forEach((docSnap) => {
        ops.push({ type: 'delete', col: colName, id: docSnap.id });
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colName);
    }
  }
  await commitBatchOps(ops);
  clearKnownSyncedIds();
}

// ==========================================
// Collection Synchronization (Atomic Batches — sem corridas nem escritas parciais)
// ==========================================
export async function syncIncomesCollection(
  newIncomes: Income[],
  previousIncomes: Income[]
): Promise<void> {
  const newMap = new Map(newIncomes.map((item) => [item.id, item]));
  const prevMap = new Map(previousIncomes.map((item) => [item.id, item]));
  const ops: BatchOp[] = [];
  const writtenIds: string[] = [];

  for (const item of newIncomes) {
    const prev = prevMap.get(item.id);
    if (!prev || JSON.stringify(prev) !== JSON.stringify(item)) {
      const payload = buildIncomePayload(item);
      ops.push({ type: 'set', col: 'incomes', id: payload.id, payload });
      writtenIds.push(payload.id);
    }
  }

  for (const prev of previousIncomes) {
    if (!newMap.has(prev.id)) {
      ops.push({ type: 'delete', col: 'incomes', id: sanitizeId(prev.id, 'inc') });
    }
  }

  await commitBatchOps(ops);
  if (writtenIds.length > 0) markIdsSynced('incomes', writtenIds);
}

export async function syncExpensesCollection(
  newExpenses: Expense[],
  previousExpenses: Expense[]
): Promise<void> {
  const newMap = new Map(newExpenses.map((item) => [item.id, item]));
  const prevMap = new Map(previousExpenses.map((item) => [item.id, item]));
  const ops: BatchOp[] = [];
  const writtenIds: string[] = [];

  for (const item of newExpenses) {
    const prev = prevMap.get(item.id);
    if (!prev || JSON.stringify(prev) !== JSON.stringify(item)) {
      const payload = buildExpensePayload(item);
      ops.push({ type: 'set', col: 'expenses', id: payload.id, payload });
      writtenIds.push(payload.id);
    }
  }

  for (const prev of previousExpenses) {
    if (!newMap.has(prev.id)) {
      ops.push({ type: 'delete', col: 'expenses', id: sanitizeId(prev.id, 'exp') });
    }
  }

  await commitBatchOps(ops);
  if (writtenIds.length > 0) markIdsSynced('expenses', writtenIds);
}

export async function syncBillsCollection(
  newBills: Bill[],
  previousBills: Bill[]
): Promise<void> {
  const newMap = new Map(newBills.map((item) => [item.id, item]));
  const prevMap = new Map(previousBills.map((item) => [item.id, item]));
  const ops: BatchOp[] = [];
  const writtenIds: string[] = [];

  for (const item of newBills) {
    const prev = prevMap.get(item.id);
    if (!prev || JSON.stringify(prev) !== JSON.stringify(item)) {
      const payload = buildBillPayload(item);
      ops.push({ type: 'set', col: 'bills', id: payload.id, payload });
      writtenIds.push(payload.id);
    }
  }

  for (const prev of previousBills) {
    if (!newMap.has(prev.id)) {
      ops.push({ type: 'delete', col: 'bills', id: sanitizeId(prev.id, 'bill') });
    }
  }

  await commitBatchOps(ops);
  if (writtenIds.length > 0) markIdsSynced('bills', writtenIds);
}

export async function syncPrioritiesCollection(
  newPriorities: MarketPriorityItem[],
  previousPriorities: MarketPriorityItem[]
): Promise<void> {
  const newMap = new Map(newPriorities.map((item) => [item.id, item]));
  const prevMap = new Map(previousPriorities.map((item) => [item.id, item]));
  const ops: BatchOp[] = [];
  const writtenIds: string[] = [];

  for (const item of newPriorities) {
    const prev = prevMap.get(item.id);
    if (!prev || JSON.stringify(prev) !== JSON.stringify(item)) {
      const payload = buildPriorityPayload(item);
      ops.push({ type: 'set', col: 'marketPriorities', id: payload.id, payload });
      writtenIds.push(payload.id);
    }
  }

  for (const prev of previousPriorities) {
    if (!newMap.has(prev.id)) {
      ops.push({ type: 'delete', col: 'marketPriorities', id: sanitizeId(prev.id, 'prio') });
    }
  }

  await commitBatchOps(ops);
  if (writtenIds.length > 0) markIdsSynced('marketPriorities', writtenIds);
}

export async function syncTripsCollection(
  newTrips: MarketTrip[],
  previousTrips: MarketTrip[]
): Promise<void> {
  const newMap = new Map(newTrips.map((item) => [item.id, item]));
  const prevMap = new Map(previousTrips.map((item) => [item.id, item]));
  const ops: BatchOp[] = [];
  const writtenIds: string[] = [];

  for (const item of newTrips) {
    const prev = prevMap.get(item.id);
    if (!prev || JSON.stringify(prev) !== JSON.stringify(item)) {
      const payload = buildTripPayload(item);
      ops.push({ type: 'set', col: 'marketTrips', id: payload.id, payload });
      writtenIds.push(payload.id);
    }
  }

  for (const prev of previousTrips) {
    if (!newMap.has(prev.id)) {
      ops.push({ type: 'delete', col: 'marketTrips', id: sanitizeId(prev.id, 'trip') });
    }
  }

  await commitBatchOps(ops);
  if (writtenIds.length > 0) markIdsSynced('marketTrips', writtenIds);
}

// ==========================================
// Reconciliação segura no boot:
// Envia para a nuvem apenas itens locais que NUNCA foram confirmados no servidor,
// sem ressuscitar itens excluídos em outros aparelhos.
// ==========================================
export async function reconcileUnsyncedLocalData(): Promise<{
  uploadedCount: number;
  remoteTotal: number;
}> {
  const remote = await fetchRemoteCollectionsFromServer();
  const known = readKnownSyncedIds();

  const remoteIncomeIds = new Set(remote.incomes.map((i) => i.id));
  const remoteExpenseIds = new Set(remote.expenses.map((e) => e.id));
  const remoteBillIds = new Set(remote.bills.map((b) => b.id));
  const remotePriorityIds = new Set(remote.priorities.map((p) => p.id));
  const remoteTripIds = new Set(remote.trips.map((t) => t.id));

  const knownIncomes = new Set(known.incomes);
  const knownExpenses = new Set(known.expenses);
  const knownBills = new Set(known.bills);
  const knownPriorities = new Set(known.marketPriorities);
  const knownTrips = new Set(known.marketTrips);

  const ops: BatchOp[] = [];

  for (const inc of getIncomes()) {
    const id = sanitizeId(inc.id, 'inc');
    if (!remoteIncomeIds.has(id) && !knownIncomes.has(id)) {
      ops.push({ type: 'set', col: 'incomes', id, payload: buildIncomePayload({ ...inc, id }) });
    }
  }

  for (const exp of getExpenses()) {
    const id = sanitizeId(exp.id, 'exp');
    if (!remoteExpenseIds.has(id) && !knownExpenses.has(id)) {
      ops.push({ type: 'set', col: 'expenses', id, payload: buildExpensePayload({ ...exp, id }) });
    }
  }

  for (const b of getBills()) {
    const id = sanitizeId(b.id, 'bill');
    if (!remoteBillIds.has(id) && !knownBills.has(id)) {
      ops.push({ type: 'set', col: 'bills', id, payload: buildBillPayload({ ...b, id }) });
    }
  }

  for (const p of getMarketPriorities()) {
    const id = sanitizeId(p.id, 'prio');
    if (!remotePriorityIds.has(id) && !knownPriorities.has(id)) {
      ops.push({
        type: 'set',
        col: 'marketPriorities',
        id,
        payload: buildPriorityPayload({ ...p, id }),
      });
    }
  }

  for (const t of getMarketTrips()) {
    const id = sanitizeId(t.id, 'trip');
    if (!remoteTripIds.has(id) && !knownTrips.has(id)) {
      ops.push({ type: 'set', col: 'marketTrips', id, payload: buildTripPayload({ ...t, id }) });
    }
  }

  if (ops.length > 0) {
    await commitBatchOps(ops);
  }

  // Registra todos os IDs agora confirmados na nuvem
  markIdsSynced('incomes', [
    ...remote.incomes.map((i) => i.id),
    ...ops.filter((o) => o.col === 'incomes').map((o) => o.id),
  ]);
  markIdsSynced('expenses', [
    ...remote.expenses.map((e) => e.id),
    ...ops.filter((o) => o.col === 'expenses').map((o) => o.id),
  ]);
  markIdsSynced('bills', [
    ...remote.bills.map((b) => b.id),
    ...ops.filter((o) => o.col === 'bills').map((o) => o.id),
  ]);
  markIdsSynced('marketPriorities', [
    ...remote.priorities.map((p) => p.id),
    ...ops.filter((o) => o.col === 'marketPriorities').map((o) => o.id),
  ]);
  markIdsSynced('marketTrips', [
    ...remote.trips.map((t) => t.id),
    ...ops.filter((o) => o.col === 'marketTrips').map((o) => o.id),
  ]);

  return {
    uploadedCount: ops.length,
    remoteTotal:
      remote.incomes.length +
      remote.expenses.length +
      remote.bills.length +
      remote.priorities.length +
      remote.trips.length,
  };
}

// ==========================================
// Sincronização manual completa (push local + verificação no servidor)
// ==========================================
export async function syncLocalStorageToFirestore(): Promise<{
  incomes: number;
  expenses: number;
  bills: number;
  priorities: number;
  trips: number;
  remoteData: {
    incomes: Income[];
    expenses: Expense[];
    bills: Bill[];
    priorities: MarketPriorityItem[];
    trips: MarketTrip[];
  };
}> {
  const localIncomes = getIncomes();
  const localExpenses = getExpenses();
  const localBills = getBills();
  const localPriorities = getMarketPriorities();
  const localTrips = getMarketTrips();

  const ops: BatchOp[] = [
    ...localIncomes.map((inc) => {
      const payload = buildIncomePayload(inc);
      return { type: 'set' as const, col: 'incomes' as const, id: payload.id, payload };
    }),
    ...localExpenses.map((exp) => {
      const payload = buildExpensePayload(exp);
      return { type: 'set' as const, col: 'expenses' as const, id: payload.id, payload };
    }),
    ...localBills.map((b) => {
      const payload = buildBillPayload(b);
      return { type: 'set' as const, col: 'bills' as const, id: payload.id, payload };
    }),
    ...localPriorities.map((p) => {
      const payload = buildPriorityPayload(p);
      return { type: 'set' as const, col: 'marketPriorities' as const, id: payload.id, payload };
    }),
    ...localTrips.map((t) => {
      const payload = buildTripPayload(t);
      return { type: 'set' as const, col: 'marketTrips' as const, id: payload.id, payload };
    }),
  ];

  await commitBatchOps(ops);

  // Recarrega do servidor para confirmar que tudo está acessível de qualquer aparelho
  const remoteData = await fetchRemoteCollectionsFromServer();

  markIdsSynced('incomes', remoteData.incomes.map((i) => i.id));
  markIdsSynced('expenses', remoteData.expenses.map((e) => e.id));
  markIdsSynced('bills', remoteData.bills.map((b) => b.id));
  markIdsSynced('marketPriorities', remoteData.priorities.map((p) => p.id));
  markIdsSynced('marketTrips', remoteData.trips.map((t) => t.id));

  saveIncomes(remoteData.incomes);
  saveExpenses(remoteData.expenses);
  saveBills(remoteData.bills);
  saveMarketPriorities(remoteData.priorities);
  saveMarketTrips(remoteData.trips);

  return {
    incomes: remoteData.incomes.length,
    expenses: remoteData.expenses.length,
    bills: remoteData.bills.length,
    priorities: remoteData.priorities.length,
    trips: remoteData.trips.length,
    remoteData,
  };
}

// Carregamento direto do servidor Firestore (sem depender apenas do cache local)
export async function fetchRemoteCollectionsFromServer(): Promise<{
  incomes: Income[];
  expenses: Expense[];
  bills: Bill[];
  priorities: MarketPriorityItem[];
  trips: MarketTrip[];
}> {
  const result = {
    incomes: [] as Income[],
    expenses: [] as Expense[],
    bills: [] as Bill[],
    priorities: [] as MarketPriorityItem[],
    trips: [] as MarketTrip[],
  };

  try {
    const [incSnap, expSnap, billSnap, prioSnap, tripSnap] = await Promise.all([
      getDocsFromServer(collection(db, 'incomes')),
      getDocsFromServer(collection(db, 'expenses')),
      getDocsFromServer(collection(db, 'bills')),
      getDocsFromServer(collection(db, 'marketPriorities')),
      getDocsFromServer(collection(db, 'marketTrips')),
    ]);

    incSnap.forEach((docSnap) => result.incomes.push(mapIncomeDoc(docSnap.data())));
    expSnap.forEach((docSnap) => result.expenses.push(mapExpenseDoc(docSnap.data())));
    billSnap.forEach((docSnap) => result.bills.push(mapBillDoc(docSnap.data())));
    prioSnap.forEach((docSnap) => result.priorities.push(mapPriorityDoc(docSnap.data())));
    tripSnap.forEach((docSnap) => result.trips.push(mapTripDoc(docSnap.data())));

    result.incomes.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    result.expenses.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    result.bills.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
    result.trips.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'incomes,expenses,bills,marketPriorities,marketTrips');
  }

  return result;
}

export const fetchRemoteCollectionsOnce = fetchRemoteCollectionsFromServer;
