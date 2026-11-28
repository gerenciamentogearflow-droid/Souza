import React, { useState, useEffect, useRef } from 'react';
import { Bill, Expense, Income, MarketPriorityItem, MarketTrip, UserName } from './types';
import {
  getBills,
  getExpenses,
  getIncomes,
  getMarketPriorities,
  getMarketTrips,
  getStoredUser,
  purgeOldMockData,
  clearAllData,
  setStoredUser,
  saveExpenses,
  saveBills,
  saveIncomes,
  saveMarketPriorities,
  saveMarketTrips,
  filterBillsByPrivacy,
} from './utils/storage';
import { getCurrentMonthStr } from './utils/formatters';
import { LoginScreen } from './components/LoginScreen';
import { TopBar } from './components/TopBar';
import { HomeScreen } from './components/HomeScreen';
import { FinancialModule, FinancialSubTab } from './components/financial/FinancialModule';
import { BillsPaymentArea } from './components/financial/BillsPaymentArea';
import { MarketModule, MarketSubTab } from './components/market/MarketModule';
import { BottomNav, MainNavTab } from './components/BottomNav';
import { CacheRecoveryModal } from './components/CacheRecoveryModal';
import { testConnection } from './utils/firebase';
import {
  subscribeIncomes,
  subscribeExpenses,
  subscribeBills,
  subscribeMarketPriorities,
  subscribeMarketTrips,
  syncLocalStorageToFirestore,
  reconcileUnsyncedLocalData,
  syncExpensesCollection,
  syncBillsCollection,
  syncIncomesCollection,
  syncPrioritiesCollection,
  syncTripsCollection,
  clearAllFirestoreDocs,
  type SnapshotSyncMeta,
} from './utils/firestoreService';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';

export default function App() {
  const [currentUser, setCurrentUser] = useState<UserName | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  // Cloud Database Status
  const [isCloudConnected, setIsCloudConnected] = useState(false);
  const [pendingOpsCount, setPendingOpsCount] = useState(0);
  const [hasPendingCloudWrites, setHasPendingCloudWrites] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // App data states
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [marketPriorities, setMarketPriorities] = useState<MarketPriorityItem[]>([]);
  const [marketTrips, setMarketTrips] = useState<MarketTrip[]>([]);

  // Refs sincronizadas imediatamente para evitar diff com estado obsoleto
  const expensesRef = useRef<Expense[]>([]);
  const billsRef = useRef<Bill[]>([]);
  const incomesRef = useRef<Income[]>([]);
  const prioritiesRef = useRef<MarketPriorityItem[]>([]);
  const tripsRef = useRef<MarketTrip[]>([]);

  // Navigation — 4 destinos claros e independentes (sem sobreposição)
  const [currentScreen, setCurrentScreen] = useState<MainNavTab>('home');
  const [financialSubTab, setFinancialSubTab] = useState<FinancialSubTab>('summary');
  const [marketSubTab, setMarketSubTab] = useState<MarketSubTab>('calculator');
  const [quickOpenTrigger, setQuickOpenTrigger] = useState<number>(0);

  // Month unificado para todo o aplicativo
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthStr());

  const [showCacheRecovery, setShowCacheRecovery] = useState(false);

  const isSyncing = pendingOpsCount > 0 || hasPendingCloudWrites;

  // 1. Carregamento inicial do cache local e verificação de sessão
  useEffect(() => {
    purgeOldMockData();
    loadAllLocalData();
    const stored = getStoredUser();
    if (stored) {
      setCurrentUser(stored);
    }
    setIsInitialized(true);
  }, []);

  // 2. Reconciliação segura + assinatura em tempo real com o Firestore na Nuvem
  useEffect(() => {
    let isActive = true;
    const unsubs: Array<() => void> = [];

    const handleMeta = (meta: SnapshotSyncMeta) => {
      if (!isActive) return;
      if (!meta.fromCache) {
        setIsCloudConnected(true);
        setSyncError(null);
      }
      setHasPendingCloudWrites(meta.hasPendingWrites);
    };

    const handleSubError = () => {
      if (!isActive) return;
      setIsCloudConnected(false);
      setSyncError('Falha ao conectar ao banco de dados. Toque em sincronizar para tentar novamente.');
    };

    const startCloudSync = async () => {
      const connected = await testConnection();
      if (!isActive) return;
      setIsCloudConnected(connected);

      if (connected) {
        try {
          setPendingOpsCount((c) => c + 1);
          const reconciled = await reconcileUnsyncedLocalData();
          if (isActive && reconciled.uploadedCount > 0) {
            setSyncFeedback(`${reconciled.uploadedCount} registro(s) local(is) enviado(s) para a nuvem.`);
            setTimeout(() => setSyncFeedback(null), 4000);
          }
        } catch (err) {
          console.error('Erro na reconciliação inicial com a nuvem:', err);
          if (isActive) {
            setSyncError('Não foi possível sincronizar dados locais pendentes com a nuvem.');
          }
        } finally {
          if (isActive) setPendingOpsCount((c) => Math.max(0, c - 1));
        }
      }

      if (!isActive) return;

      unsubs.push(
        subscribeIncomes((remoteIncomes, meta) => {
          if (!isActive) return;
          incomesRef.current = remoteIncomes;
          setIncomes(remoteIncomes);
          handleMeta(meta);
        }, handleSubError)
      );

      unsubs.push(
        subscribeExpenses((remoteExpenses, meta) => {
          if (!isActive) return;
          expensesRef.current = remoteExpenses;
          setExpenses(remoteExpenses);
          handleMeta(meta);
        }, handleSubError)
      );

      unsubs.push(
        subscribeBills((remoteBills, meta) => {
          if (!isActive) return;
          billsRef.current = remoteBills;
          setBills(remoteBills);
          handleMeta(meta);
        }, handleSubError)
      );

      unsubs.push(
        subscribeMarketPriorities((remotePriorities, meta) => {
          if (!isActive) return;
          prioritiesRef.current = remotePriorities;
          setMarketPriorities(remotePriorities);
          handleMeta(meta);
        }, handleSubError)
      );

      unsubs.push(
        subscribeMarketTrips((remoteTrips, meta) => {
          if (!isActive) return;
          tripsRef.current = remoteTrips;
          setMarketTrips(remoteTrips);
          handleMeta(meta);
        }, handleSubError)
      );
    };

    startCloudSync();

    const handleOnline = () => {
      testConnection().then((ok) => {
        if (isActive) {
          setIsCloudConnected(ok);
          if (ok) setSyncError(null);
        }
      });
    };

    const handleOffline = () => {
      if (isActive) setIsCloudConnected(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      isActive = false;
      unsubs.forEach((u) => u());
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const loadAllLocalData = () => {
    const localExpenses = getExpenses();
    const localBills = getBills();
    const localIncomes = getIncomes();
    const localPriorities = getMarketPriorities();
    const localTrips = getMarketTrips();

    expensesRef.current = localExpenses;
    billsRef.current = localBills;
    incomesRef.current = localIncomes;
    prioritiesRef.current = localPriorities;
    tripsRef.current = localTrips;

    setExpenses(localExpenses);
    setBills(localBills);
    setIncomes(localIncomes);
    setMarketPriorities(localPriorities);
    setMarketTrips(localTrips);
  };

  const handleForceSyncToCloud = async () => {
    try {
      setPendingOpsCount((c) => c + 1);
      setSyncFeedback(null);
      setSyncError(null);

      const res = await syncLocalStorageToFirestore();

      incomesRef.current = res.remoteData.incomes;
      expensesRef.current = res.remoteData.expenses;
      billsRef.current = res.remoteData.bills;
      prioritiesRef.current = res.remoteData.priorities;
      tripsRef.current = res.remoteData.trips;

      setIncomes(res.remoteData.incomes);
      setExpenses(res.remoteData.expenses);
      setBills(res.remoteData.bills);
      setMarketPriorities(res.remoteData.priorities);
      setMarketTrips(res.remoteData.trips);
      setIsCloudConnected(true);

      const total = res.expenses + res.bills + res.incomes + res.priorities + res.trips;
      setSyncFeedback(`Sincronizado! ${total} registros confirmados na nuvem.`);
      setTimeout(() => setSyncFeedback(null), 4000);
    } catch (err) {
      console.error('Erro na sincronização com a nuvem:', err);
      setIsCloudConnected(false);
      setSyncError('Não foi possível sincronizar com o banco de dados. Verifique sua internet.');
      setSyncFeedback('Erro ao conectar ao banco de dados.');
      setTimeout(() => setSyncFeedback(null), 4000);
    } finally {
      setPendingOpsCount((c) => Math.max(0, c - 1));
    }
  };

  const handleDataRestored = (restoredExpenses: Expense[], restoredBills?: Bill[]) => {
    if (restoredExpenses && restoredExpenses.length > 0) {
      expensesRef.current = restoredExpenses;
      setExpenses(restoredExpenses);
    }
    if (restoredBills && restoredBills.length > 0) {
      billsRef.current = restoredBills;
      setBills(restoredBills);
    }
    setSyncError(null);
    setSyncFeedback('Dados do cache restaurados e salvos na nuvem!');
    setTimeout(() => setSyncFeedback(null), 4000);
  };

  const runCloudMutation = async (label: string, fn: () => Promise<void>) => {
    setPendingOpsCount((c) => c + 1);
    try {
      await fn();
      setIsCloudConnected(true);
      setSyncError(null);
    } catch (err) {
      console.error(`Erro ao persistir ${label} no Firestore:`, err);
      setSyncError(`Erro ao salvar ${label} na nuvem. Toque em "Sincronizar" para tentar novamente.`);
    } finally {
      setPendingOpsCount((c) => Math.max(0, c - 1));
    }
  };

  const handleUpdateExpenses = (newExpenses: Expense[]) => {
    const prev = expensesRef.current;
    expensesRef.current = newExpenses;
    setExpenses(newExpenses);
    saveExpenses(newExpenses);
    void runCloudMutation('despesas', () => syncExpensesCollection(newExpenses, prev));
  };

  const handleUpdateBills = (newBills: Bill[]) => {
    const prev = billsRef.current;
    billsRef.current = newBills;
    setBills(newBills);
    saveBills(newBills);
    void runCloudMutation('contas', () => syncBillsCollection(newBills, prev));
  };

  const handleUpdateIncomes = (newIncomes: Income[]) => {
    const prev = incomesRef.current;
    incomesRef.current = newIncomes;
    setIncomes(newIncomes);
    saveIncomes(newIncomes);
    void runCloudMutation('receitas', () => syncIncomesCollection(newIncomes, prev));
  };

  const handleUpdatePriorities = (newPriorities: MarketPriorityItem[]) => {
    const prev = prioritiesRef.current;
    prioritiesRef.current = newPriorities;
    setMarketPriorities(newPriorities);
    saveMarketPriorities(newPriorities);
    void runCloudMutation('prioridades', () => syncPrioritiesCollection(newPriorities, prev));
  };

  const handleUpdateTrips = (newTrips: MarketTrip[]) => {
    const prev = tripsRef.current;
    tripsRef.current = newTrips;
    setMarketTrips(newTrips);
    saveMarketTrips(newTrips);
    void runCloudMutation('compras de mercado', () => syncTripsCollection(newTrips, prev));
  };

  const handleLoginSuccess = (user: UserName) => {
    setCurrentUser(user);
    setStoredUser(user);
    setCurrentScreen('home');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setStoredUser(null);
    setCurrentScreen('home');
  };

  const handleSwitchUser = (newUser: UserName) => {
    setCurrentUser(newUser);
    setStoredUser(newUser);
  };

  const handleResetData = async () => {
    try {
      setPendingOpsCount((c) => c + 1);
      clearAllData();
      await clearAllFirestoreDocs();
      expensesRef.current = [];
      billsRef.current = [];
      incomesRef.current = [];
      prioritiesRef.current = [];
      tripsRef.current = [];
      setExpenses([]);
      setBills([]);
      setIncomes([]);
      setMarketPriorities([]);
      setMarketTrips([]);
      setSyncError(null);
      setSyncFeedback('Todas as contas foram apagadas do app e da nuvem!');
      setTimeout(() => setSyncFeedback(null), 4000);
    } catch (err) {
      console.error('Erro ao resetar dados:', err);
      setSyncError('Erro ao limpar dados na nuvem. Verifique sua conexão.');
    } finally {
      setPendingOpsCount((c) => Math.max(0, c - 1));
    }
  };

  const handleNavigateToFinancial = (subTab: FinancialSubTab = 'summary', openAdd = false) => {
    setFinancialSubTab(subTab);
    setCurrentScreen('financial');
    if (openAdd) setQuickOpenTrigger((n) => n + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateToBills = (openAdd = false) => {
    setCurrentScreen('bills');
    if (openAdd) setQuickOpenTrigger((n) => n + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateToMarket = (subTab: MarketSubTab = 'calculator') => {
    setMarketSubTab(subTab);
    setCurrentScreen('market');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBottomNavChange = (tab: MainNavTab) => {
    setCurrentScreen(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-[#0a0d14] flex items-center justify-center text-slate-400 text-xs">
        <Loader2 className="w-5 h-5 text-emerald-400 animate-spin mr-2" />
        Carregando Souza Gestão...
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginScreen
        onLoginSuccess={handleLoginSuccess}
        isCloudConnected={isCloudConnected}
      />
    );
  }

  const pendingBillsCount = filterBillsByPrivacy(bills, currentUser).filter(
    (b) => !b.isPaid && b.dueDate.startsWith(selectedMonth)
  ).length;

  return (
    <div className="min-h-screen bg-[#0a0d14] text-slate-100 flex flex-col">
      <TopBar
        currentUser={currentUser}
        onSwitchUser={handleSwitchUser}
        onLogout={handleLogout}
        onResetData={handleResetData}
        isCloudConnected={isCloudConnected}
        onForceSyncToCloud={handleForceSyncToCloud}
        onOpenCacheRecovery={() => setShowCacheRecovery(true)}
        isSyncing={isSyncing}
        syncFeedback={syncFeedback}
      />

      <main className="flex-1 max-w-xl md:max-w-3xl w-full mx-auto px-4 pt-5 pb-24">
        {syncError && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 text-xs text-rose-200 min-w-0">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="leading-snug">{syncError}</span>
            </div>
            <button
              type="button"
              onClick={handleForceSyncToCloud}
              disabled={isSyncing}
              className="px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-semibold text-xs flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>Sincronizar</span>
            </button>
          </div>
        )}

        {currentScreen === 'home' && (
          <HomeScreen
            currentUser={currentUser}
            expenses={expenses}
            bills={bills}
            incomes={incomes}
            marketPriorities={marketPriorities}
            marketTrips={marketTrips}
            selectedMonth={selectedMonth}
            onSelectMonth={setSelectedMonth}
            onNavigateToFinancial={handleNavigateToFinancial}
            onNavigateToBills={handleNavigateToBills}
            onNavigateToMarket={handleNavigateToMarket}
          />
        )}

        {currentScreen === 'bills' && (
          <BillsPaymentArea
            currentUser={currentUser}
            bills={bills}
            expenses={expenses}
            onUpdateBills={handleUpdateBills}
            selectedMonth={selectedMonth}
            onSelectMonth={setSelectedMonth}
            openAddSignal={quickOpenTrigger}
          />
        )}

        {currentScreen === 'financial' && (
          <FinancialModule
            currentUser={currentUser}
            expenses={expenses}
            bills={bills}
            incomes={incomes}
            onUpdateExpenses={handleUpdateExpenses}
            onUpdateBills={handleUpdateBills}
            onUpdateIncomes={handleUpdateIncomes}
            selectedMonth={selectedMonth}
            onSelectMonth={setSelectedMonth}
            activeSubTab={financialSubTab}
            onChangeSubTab={setFinancialSubTab}
            openAddSignal={quickOpenTrigger}
          />
        )}

        {currentScreen === 'market' && (
          <MarketModule
            currentUser={currentUser}
            marketPriorities={marketPriorities}
            marketTrips={marketTrips}
            expenses={expenses}
            onUpdatePriorities={handleUpdatePriorities}
            onUpdateTrips={handleUpdateTrips}
            onUpdateExpenses={handleUpdateExpenses}
            selectedMonth={selectedMonth}
            onSelectMonth={setSelectedMonth}
            activeSubTab={marketSubTab}
            onChangeSubTab={setMarketSubTab}
          />
        )}
      </main>

      <BottomNav
        activeTab={currentScreen}
        onChangeTab={handleBottomNavChange}
        pendingBillsCount={pendingBillsCount}
      />

      <CacheRecoveryModal
        isOpen={showCacheRecovery}
        onClose={() => setShowCacheRecovery(false)}
        onDataRestored={handleDataRestored}
      />
    </div>
  );
}
