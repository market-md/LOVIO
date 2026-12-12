import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  fetchNotifications,
  getDemoCouple,
} from '../lib/lovioService';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { AppNotification, CoupleSpace, UserProfile } from '../types/lovio';

interface AuthContextValue {
  user: UserProfile | null;
  couple: CoupleSpace | null;
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  isSupabaseMode: boolean;
  isDemoMode: boolean;
  setupModalOpen: boolean;
  setSetupModalOpen: (open: boolean) => void;
  enterDemoMode: () => Promise<void>;
  exitDemoMode: () => void;
  refreshMe: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    consent: boolean;
  }) => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<string>;
  updateUserProfile: (patch: Partial<UserProfile>) => Promise<void>;
  deleteAccount: () => Promise<void>;
  setCouple: (couple: CoupleSpace | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEMO_USER: UserProfile = {
  id: 'demo-alina',
  email: 'alina.demo@lovio.app',
  name: 'Алина',
  role: 'user',
  plan: 'premium',
  coupleId: 'demo-couple-1',
  privacyPublicProfile: false,
  privacyAllowPartnerNotify: true,
  consentAcceptedAt: '2026-01-15T10:00:00.000Z',
  createdAt: '2026-01-15T10:00:00.000Z',
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [couple, setCouple] = useState<CoupleSpace | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [setupModalOpen, setSetupModalOpen] = useState(false);

  const refreshNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      return;
    }
    const list = await fetchNotifications(user.id, isDemoMode);
    setNotifications(list);
  }, [user, isDemoMode]);

  const loadSupabaseProfile = useCallback(async (uid: string) => {
    if (!supabase) return;
    const { data: profile } = await supabase
      .from('profiles')
      .select('*, subscriptions(plan)')
      .eq('id', uid)
      .maybeSingle();

    if (!profile) {
      setUser(null);
      setCouple(null);
      return;
    }

    const { data: membership } = await supabase
      .from('couple_members')
      .select('couple_id')
      .eq('user_id', uid)
      .maybeSingle();

    let loadedCouple: CoupleSpace | null = null;
    if (membership?.couple_id) {
      const { data: coupleRow } = await supabase
        .from('couples')
        .select('*')
        .eq('id', membership.couple_id)
        .maybeSingle();

      const { data: membersRows } = await supabase
        .from('couple_members')
        .select('user_id, profiles(name, avatar_url)')
        .eq('couple_id', membership.couple_id);

      if (coupleRow) {
        loadedCouple = {
          id: coupleRow.id,
          name: coupleRow.name,
          startedAt: coupleRow.started_at,
          memberIds: (membersRows || []).map((m) => m.user_id),
          members: (membersRows || []).map((m) => {
            const prof = m.profiles as unknown as { name?: string; avatar_url?: string } | null;
            return {
              id: m.user_id,
              name: prof?.name || 'Партнёр',
              avatarUrl: prof?.avatar_url || undefined,
            };
          }),
          inviteCode: coupleRow.invite_code || undefined,
          privacySharedOnly: Boolean(coupleRow.privacy_shared_only),
          createdAt: coupleRow.created_at,
        };
      }
    }

    const subs = profile.subscriptions as Array<{ plan?: string }> | { plan?: string } | undefined;
    const plan = (Array.isArray(subs) ? subs[0]?.plan : subs?.plan) === 'premium' ? 'premium' : 'free';

    const mappedUser: UserProfile = {
      id: profile.id,
      email: profile.email,
      name: profile.name,
      avatarUrl: profile.avatar_url || undefined,
      role: profile.role === 'admin' ? 'admin' : 'user',
      plan,
      coupleId: loadedCouple?.id,
      privacyPublicProfile: Boolean(profile.privacy_public_profile),
      privacyAllowPartnerNotify: Boolean(profile.privacy_allow_partner_notify),
      consentAcceptedAt: profile.consent_accepted_at,
      banned: Boolean(profile.is_banned),
      createdAt: profile.created_at,
    };

    setUser(mappedUser);
    setCouple(loadedCouple);

    const notifs = await fetchNotifications(mappedUser.id, false);
    setNotifications(notifs);
  }, []);

  const refreshMe = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      if (isDemoMode) {
        setUser(DEMO_USER);
        setCouple(getDemoCouple());
        setNotifications(await fetchNotifications(DEMO_USER.id, true));
      } else {
        setUser(null);
        setCouple(null);
        setNotifications([]);
      }
      return;
    }

    const { data } = await supabase.auth.getSession();
    if (data.session?.user) {
      await loadSupabaseProfile(data.session.user.id);
    } else {
      setUser(null);
      setCouple(null);
      setNotifications([]);
    }
  }, [isDemoMode, loadSupabaseProfile]);

  useEffect(() => {
    let active = true;
    (async () => {
      await refreshMe();
      if (active) setLoading(false);
    })();

    if (isSupabaseConfigured && supabase) {
      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!active) return;
        if (session?.user) {
          loadSupabaseProfile(session.user.id);
        } else {
          setUser(null);
          setCouple(null);
          setNotifications([]);
        }
      });
      return () => {
        active = false;
        listener.subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, [refreshMe, loadSupabaseProfile]);

  const enterDemoMode = async () => {
    setIsDemoMode(true);
    setUser(DEMO_USER);
    setCouple(getDemoCouple());
    setNotifications(await fetchNotifications(DEMO_USER.id, true));
    setSetupModalOpen(false);
  };

  const exitDemoMode = () => {
    setIsDemoMode(false);
    setUser(null);
    setCouple(null);
    setNotifications([]);
  };

  const login = async (email: string, password: string) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase не настроен. Укажите VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY или используйте Demo Mode.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      throw new Error(error?.message || 'Неверный email или пароль.');
    }
    await loadSupabaseProfile(data.user.id);
  };

  const register = async (payload: {
    name: string;
    email: string;
    password: string;
    consent: boolean;
  }) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Supabase не настроен. Укажите VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY.');
    }
    if (!payload.consent) {
      throw new Error('Необходимо согласие на обработку данных.');
    }
    const { data, error } = await supabase.auth.signUp({
      email: payload.email,
      password: payload.password,
      options: {
        data: { name: payload.name },
      },
    });
    if (error) {
      throw new Error(error.message);
    }
    if (data.user && data.session) {
      await loadSupabaseProfile(data.user.id);
    }
  };

  const logout = async () => {
    if (isDemoMode) {
      exitDemoMode();
      return;
    }
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setCouple(null);
    setNotifications([]);
  };

  const resetPassword = async (email: string) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Сброс пароля недоступен без подключённого Supabase.');
    }
    const redirectTo = `${window.location.origin}${window.location.pathname}#/auth`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw new Error(error.message);
    return 'Письмо для сброса пароля отправлено на указанный email.';
  };

  const updateUserProfile = async (patch: Partial<UserProfile>) => {
    if (!user) throw new Error('Требуется авторизация.');
    if (!isSupabaseConfigured || !supabase) {
      if (!isDemoMode) throw new Error('Supabase не настроен.');
      setUser({ ...user, ...patch });
      return;
    }
    const updateFields: Record<string, unknown> = {};
    if (typeof patch.name === 'string') updateFields.name = patch.name;
    if (typeof patch.privacyPublicProfile === 'boolean') {
      updateFields.privacy_public_profile = patch.privacyPublicProfile;
    }
    if (typeof patch.privacyAllowPartnerNotify === 'boolean') {
      updateFields.privacy_allow_partner_notify = patch.privacyAllowPartnerNotify;
    }
    const { error } = await supabase.from('profiles').update(updateFields).eq('id', user.id);
    if (error) throw new Error('Не удалось обновить профиль.');
    setUser({ ...user, ...patch });
  };

  const deleteAccount = async () => {
    if (!user) return;
    if (!isSupabaseConfigured || !supabase) {
      exitDemoMode();
      return;
    }
    const { error } = await supabase.functions.invoke('couple-invites', {
      body: { action: 'delete_account' },
    });
    if (error) throw new Error('Не удалось удалить аккаунт.');
    await supabase.auth.signOut();
    setUser(null);
    setCouple(null);
    setNotifications([]);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        couple,
        notifications,
        unreadCount,
        loading,
        isSupabaseMode: isSupabaseConfigured,
        isDemoMode,
        setupModalOpen,
        setSetupModalOpen,
        enterDemoMode,
        exitDemoMode,
        refreshMe,
        refreshNotifications,
        login,
        register,
        logout,
        resetPassword,
        updateUserProfile,
        deleteAccount,
        setCouple,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
