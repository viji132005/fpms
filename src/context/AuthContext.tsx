import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, StaffProfile, Department, Notification, InstitutionSettings } from '../types/index.ts';
import { authFetch, authFetchJson } from '../utils/api.ts';

interface AuthContextType {
  user: User | null;
  profile: StaffProfile | null;
  department: Department | null;
  institution: InstitutionSettings | null;
  isLoading: boolean;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  notifications: Notification[];
  unreadCount: number;
  isMasterAdmin: boolean;
  login: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [department, setDepartment] = useState<Department | null>(null);
  const [institution, setInstitution] = useState<InstitutionSettings | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const fetchAuthUser = async () => {
    try {
      const { data, status } = await authFetchJson<{
        user?: User;
        profile?: StaffProfile;
        department?: Department;
        institution?: InstitutionSettings;
      }>('/api/auth/me');

      if (status === 200 && data?.user) {
        setUser(data.user);
        setProfile(data.profile || null);
        setDepartment(data.department || null);
        if (data.institution) {
          setInstitution(data.institution);
        }
        return;
      }
      setUser(null);
      setProfile(null);
      setDepartment(null);
      setInstitution(null);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchNotifications = async () => {
    if (!user) return;
    try {
      const { data, status } = await authFetchJson<Notification[]>('/api/notifications');
      if (status === 200 && Array.isArray(data)) {
        setNotifications(data);
      } else if (status === 401) {
        setNotifications([]);
      }
    } catch {
      // Benign catch for background polling during offline or reload states
    }
  };

  useEffect(() => {
    try {
      for (const key of ['fpms_auth_token', 'fpms_token', 'fpms_user', 'fpms_department', 'fpms_profile']) localStorage.removeItem(key);
    } catch { /* Cookies alone are sufficient. */ }
    const expire = () => {
      setUser(null); setProfile(null); setDepartment(null); setInstitution(null);
      setNotifications([]); setActiveTab('dashboard');
    };
    window.addEventListener('fpms:expired', expire);
    fetchAuthUser();
    return () => window.removeEventListener('fpms:expired', expire);
  }, []);

  useEffect(() => {
    if (user && !user.mustChangePassword) {
      fetchNotifications();
      // Periodically refresh notifications every 30 seconds
      const interval = setInterval(fetchNotifications, 30000);
      return () => clearInterval(interval);
    } else {
      setNotifications([]);
    }
  }, [user]);

  const login = async (email: string, pass: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password: pass }),
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'Login failed' };
      }
      setUser(data.user);
      setProfile(data.profile);
      setDepartment(data.department);
      setInstitution(data.institution);
      const isMaster = data.user.role === 'ADMIN' && data.user.departmentId === null;
      setActiveTab(isMaster ? 'departments' : 'dashboard');
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error' };
    }
  };

  const logout = async () => {
    try {
      const result = await authFetch('/api/auth/logout', { method: 'POST' });
      if (!result.ok) throw Error();
    } catch {
      window.alert('Could not sign out. Reconnect and try again.');
      return;
    }
    {
      setInstitution(null);
      setNotifications([]);
      setUser(null);
      setProfile(null);
      setDepartment(null);
      setActiveTab('dashboard');
    }
  };

  const unreadCount = notifications.filter((n) => {
    if (n.isRead) return false;
    // Expired notices that are not bookmarked do not inflate the active unread counter
    if (n.validUntil && new Date(n.validUntil).getTime() < Date.now() && !n.isSaved) {
      return false;
    }
    return true;
  }).length;

  const isMasterAdmin = user?.role === 'ADMIN' && user.departmentId === null;

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        department,
        institution,
        isLoading,
        activeTab,
        setActiveTab,
        notifications,
        unreadCount,
        isMasterAdmin,
        login,
        logout,
        refreshAuth: fetchAuthUser,
        refreshNotifications: fetchNotifications,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
