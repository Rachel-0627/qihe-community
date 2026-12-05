import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
// @ts-ignore
import { supabase } from '@/db/supabase';
import type { User } from '@supabase/supabase-js';
// @ts-ignore
import type { Profile } from '@/types/types';
import { toast } from 'sonner';

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || '获取用户信息失败');
  }
  return data;
}
// 用户可自行修改的字段白名单；其余字段由数据库触发器强制拦截
// （见 supabase/migrations/20260822090000_lock_profile_privileged_fields.sql）
const EDITABLE_PROFILE_FIELDS = ['nickname', 'avatar_url', 'bio'] as const;
export type EditableProfile = Pick<Profile, (typeof EDITABLE_PROFILE_FIELDS)[number]>;

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  profileLoading: boolean;
  profileError: Error | null;
  signInWithUsername: (username: string, password: string) => Promise<{ error: Error | null }>;
  signUpWithUsername: (username: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (payload: Partial<EditableProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<Error | null>(null);

  const sessionUserId = useRef<string | null>(null);
  const profileRequest = useRef(0);

  const loadProfile = useCallback(async (userId: string) => {
    const request = ++profileRequest.current;
    setProfileLoading(true);
    setProfileError(null);
    try {
      const result = await getProfile(userId);
      if (request === profileRequest.current) setProfile(result);
    } catch (error) {
      if (request !== profileRequest.current) return;
      setProfile(null);
      setProfileError(error instanceof Error ? error : new Error('获取用户信息失败'));
    } finally {
      if (request === profileRequest.current) setProfileLoading(false);
    }
  }, []);

  const refreshProfile = async () => {
    if (user) await loadProfile(user.id);
  };

  useEffect(() => {
    let disposed = false;
    let receivedAuthEvent = false;
    let updateTimer: ReturnType<typeof setTimeout> | undefined;

    function syncUser(nextUser: User | null, reloadProfile = false) {
      const nextId = nextUser?.id ?? null;
      const changed = sessionUserId.current !== nextId;
      if (changed) {
        sessionUserId.current = nextId;
        profileRequest.current++;
        setProfile(null);
        setProfileError(null);
        setProfileLoading(!!nextId);
      }
      if (changed || reloadProfile) setUser(nextUser);
      if (nextId && (changed || reloadProfile)) {
        clearTimeout(updateTimer);
        updateTimer = setTimeout(() => {
          if (!disposed && sessionUserId.current === nextId) void loadProfile(nextId);
        }, 0);
      }
    }

    supabase.auth.getSession()
      .then(({ data: { session } }) => {
        if (!disposed && !receivedAuthEvent) syncUser(session?.user ?? null);
      })
      .catch((error) => {
        if (!disposed && !receivedAuthEvent) toast.error(`获取用户信息失败: ${error.message}`);
      })
      .finally(() => {
        if (!disposed) setLoading(false);
      });

    // Supabase can emit SIGNED_IN again on focus, followed by TOKEN_REFRESHED.
    // A session update for the same user leaves the active profile and editor mounted.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (disposed) return;
      receivedAuthEvent = true;
      syncUser(session?.user ?? null, event === 'USER_UPDATED');
      setLoading(false);
    });

    return () => {
      disposed = true;
      clearTimeout(updateTimer);
      sessionUserId.current = null;
      profileRequest.current++;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signInWithUsername = async (username: string, password: string) => {
    try {
      const email = `${username}@miaoda.com`;
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signUpWithUsername = async (username: string, password: string) => {
    try {
      const email = `${username}@miaoda.com`;
      const { error } = await supabase.auth.signUp({
        email,
        password,
      });

      if (error) throw error;
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const updateProfile = async (payload: Partial<EditableProfile>) => {
    if (!user) throw new Error('未登录');

    // 只提交白名单内的字段，防止误传或被篡改的字段打到数据库
    const safePayload: Partial<EditableProfile> = {};
    for (const key of EDITABLE_PROFILE_FIELDS) {
      if (key in payload) {
        Object.assign(safePayload, { [key]: payload[key] });
      }
    }
    if (Object.keys(safePayload).length === 0) return;

    const { error } = await supabase.from('profiles').update(safePayload).eq('id', user.id);
    if (error) throw error;
    await refreshProfile();
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    sessionUserId.current = null;
    profileRequest.current++;
    setUser(null);
    setProfile(null);
    setProfileError(null);
    setProfileLoading(false);
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, profileLoading, profileError, signInWithUsername, signUpWithUsername, signOut, refreshProfile, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
