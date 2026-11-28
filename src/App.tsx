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
} from './utils/storage';
import { getCurrentMonthStr } from './utils/formatters';
import { LoginScreen } from './components/LoginScreen';
import { TopBar } from './components/TopBar';
import { HomeScreen } from './components/HomeScreen';
import { FinancialModule } from './components/financial/FinancialModule';
import { MarketModule } from './components/market/MarketModule';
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

  // App data states (in-memory + cached in localStorage + synchronized in real time with Firestore)
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [marketPriorities, setMarketPriorities] = useState<MarketPriorityItem[]>([]);
  const [marketTrips, setMarketTrips] = useState<MarketTrip[]>([]);

  // Refs sincronizadas imediatamente para evitar diff com estado obsoleto em edições rápidas
  const expensesRef = useRef<Expense[]>([]);
  const billsRef = useRef<Bill[]>([]);
  const incomesRef = useRef<Income[]>([]);
  const prioritiesRef = useRef<MarketPriorityItem[]>([]);
  const tripsRef = useRef<MarketTrip[]>([]);

  // Navigation
  const [currentScreen, setCurrentScreen] = useState<'home' | 'financial' | 'market'>('home');
  const [financialSubTab, setFinancialSubTab] = useState<'summary' | 'incomes' | 'expenses' | 'bills'>('summary');
  const [marketSubTab, setMarketSubTab] = useState<'calculator' | 'priorities' | 'history'>('calculator');

  // Month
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

  // 2. Reconciliação segura + assinatura em tempo real com o Firestore na Nuvem (multi-aparelho)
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
      setSyncError('Falha ao conectar ao banco de dados na nuvem. Toque em sincronizar para tentar novamente.');
    };

    const startCloudSync = async () => {
      const connected = await testConnection();
      if (!isActive) return;
      setIsCloudConnected(connected);

      // Antes de assinar os snapshots, garante que dados criados offline/localmente
      // que nunca subiram para o servidor sejam enviados primeiro (sem perder nem duplicar).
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

      // Inicia assinaturas em tempo real em todas as coleções familiares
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

  // Força sincronização completa (envia dados locais + recarrega direto do servidor Firestore)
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
      setSyncFeedback(`Sincronizado! ${total} registros confirmados no banco de dados.`);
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

  // Helper comum para persistir em lote atômico no Firestore com rastreamento de erro e status
  const runCloudMutation = async (label: string, fn: () => Promise<void>) => {
    setPendingOpsCount((c) => c + 1);
    try {
      await fn();
      setIsCloudConnected(true);
      setSyncError(null);
    } catch (err) {
      console.error(`Erro ao persistir ${label} no Firestore:`, err);
      setSyncError(`Erro ao salvar ${label} na nuvem. Toque em "Sincronizar agora" para tentar novamente.`);
    } finally {
      setPendingOpsCount((c) => Math.max(0, c - 1));
    }
  };

  // Mutadores com sincronização atômica em lote para o Firestore + cache local imediato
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

  const handleNavigateToFinancial = (subTab?: 'summary' | 'incomes' | 'expenses' | 'bills') => {
    if (subTab) setFinancialSubTab(subTab);
    setCurrentScreen('financial');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavigateToMarket = (subTab?: 'calculator' | 'priorities' | 'history') => {
    if (subTab) setMarketSubTab(subTab);
    setCurrentScreen('market');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBottomNavChange = (tab: MainNavTab) => {
    if (tab === 'home') {
      setCurrentScreen('home');
    } else if (tab === 'financial') {
      setFinancialSubTab('summary');
      setCurrentScreen('financial');
    } else if (tab === 'bills') {
      setFinancialSubTab('bills');
      setCurrentScreen('financial');
    } else if (tab === 'market') {
      setCurrentScreen('market');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-[#0a0d14] flex items-center justify-center text-slate-400 text-xs">
        <Loader2 className="w-5 h-5 text-emerald-400 animate-spin mr-2" />
        Carregando Souza Gestão e Banco de Dados na Nuvem...
      </div>
    );
  }

  // Se não estiver logado, exibe tela de login fixo (Mafran / Naiely)
  if (!currentUser) {
    return (
      <LoginScreen
        onLoginSuccess={handleLoginSuccess}
        isCloudConnected={isCloudConnected}
      />
    );
  }

  const pendingBillsCount = bills.filter(
    (b) => !b.isPaid && b.dueDate.startsWith(selectedMonth)
  ).length;

  let activeNavTab: MainNavTab = 'home';
  if (currentScreen === 'home') activeNavTab = 'home';
  else if (currentScreen === 'market') activeNavTab = 'market';
  else if (currentScreen === 'financial') {
    activeNavTab = financialSubTab === 'bills' ? 'bills' : 'financial';
  }

  return (
    <div className="min-h-screen bg-[#0a0d14] text-slate-100 flex flex-col">
      {/* Top Bar Fixa com Identificação do Usuário e Status do Banco na Nuvem */}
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

      {/* Main Container */}
      <main className="flex-1 max-w-lg w-full mx-auto px-4 pt-4 pb-20">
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
              className="px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-slate-950 font-semibold text-[11px] flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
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
            onNavigateToFinancial={handleNavigateToFinancial}
            onNavigateToMarket={handleNavigateToMarket}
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
            onBackToHome={() => setCurrentScreen('home')}
            initialSubTab={financialSubTab}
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
            onBackToHome={() => setCurrentScreen('home')}
            initialSubTab={marketSubTab}
          />
        )}
      </main>

      {/* Navegação Inferior para Polegar no Celular */}
      <BottomNav
        activeTab={activeNavTab}
        onChangeTab={handleBottomNavChange}
        pendingBillsCount={pendingBillsCount}
      />

      {/* Modal de Recuperação de Cache do Aparelho */}
      <CacheRecoveryModal
        isOpen={showCacheRecovery}
        onClose={() => setShowCacheRecovery(false)}
        onDataRestored={handleDataRestored}
      />
    </div>
  );
}
