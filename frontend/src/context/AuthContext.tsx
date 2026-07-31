import React, { createContext, useContext, useState } from 'react';

export interface UserProfile {
  role: 'Student' | 'Faculty' | 'Admin';
  name: string;
  mobile: string;
  email: string;
  
  // Student Specific
  enrollment?: string;
  rollNo?: string;
  semester?: string;
  division?: string;

  // Faculty Specific
  facultyId?: string;
  department?: string;
  subjects?: string[];

  // Admin Specific
  adminId?: string;
}

interface AuthContextType {
  user: UserProfile | null;
  login: (userData: UserProfile) => void;
  logout: () => void;
  updateUser: (userData: UserProfile) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(() => {
    const savedUser = localStorage.getItem('smartTimeUser');
    return savedUser ? JSON.parse(savedUser) : null;
  });

  const login = (userData: UserProfile) => {
    setUser(userData);
    localStorage.setItem('smartTimeUser', JSON.stringify(userData));
  };
  
  const logout = () => {
    setUser(null);
    localStorage.removeItem('smartTimeUser');
  };
  
  const updateUser = (userData: UserProfile) => {
    setUser(userData);
    localStorage.setItem('smartTimeUser', JSON.stringify(userData));
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser }}>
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
