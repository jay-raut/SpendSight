"use client";

import type React from "react";

import { createContext, useContext, useEffect, useState } from "react";

import { useRouter } from "next/navigation";

interface User {
  id: string;
  name: string;
  username: string; // Changed from email to username
  createdAt: string;
}

interface AuthContextType {
  user: User | null;
  login: (username: string, password: string) => Promise<{ success: boolean; error?: string }>; // Added login function
  register: (username: string, password: string) => Promise<{ success: boolean; error?: string }>; // Added register function
  logout: () => void;
  validateToken: () => Promise<boolean>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  const validateToken = async () => {
    setIsLoading(true); //set loading to true before checking token since its a async operation
    const token = localStorage.getItem("authToken");
    if (!token) {
      setIsLoading(false);
      return false;
    }
    try {
      const res = await fetch("http://localhost:8000/auth/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      if (!res.ok) {
        setUser(null);
        localStorage.removeItem("authToken");
        localStorage.removeItem("currentUser");
        setIsLoading(false);
        return false;
      }

      const data = await res.json();
      setUser(data.user);
      setIsLoading(false);
      return true;
    } catch {
      setUser(null);
      localStorage.removeItem("authToken");
      localStorage.removeItem("currentUser");
      setIsLoading(false);
      return false;
    }
  };

  useEffect(() => {
    validateToken();
  }, []);

  const login = async (username: string, password: string) => {
    try {
      const response = await fetch("http://localhost:8000/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (response.ok) {
        console.log(data);
        // Store token and user data
        localStorage.setItem("authToken", data.token);
        localStorage.setItem("currentUser", JSON.stringify(data.user));
        setUser(data.user);
        router.push("/dashboard");
        return { success: true };
      } else {
        return { success: false, error: data.message || "Login failed" };
      }
    } catch (error) {
      return { success: false, error: "Network error. Please try again." };
    }
  };

  const register = async (username: string, password: string) => {
    try {
      const response = await fetch("http://localhost:8000/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (response.ok) {
        console.log(data);
        // Store token and user data
        localStorage.setItem("authToken", data.token);
        localStorage.setItem("currentUser", JSON.stringify(data.user));
        setUser(data.user);
        router.push("/dashboard");
        return { success: true };
      } else {
        return { success: false, error: data.message || "Registration failed" };
      }
    } catch (error) {
      return { success: false, error: "Network error. Please try again." };
    }
  };

  const logout = () => {
    localStorage.removeItem("authToken");
    localStorage.removeItem("currentUser");
    setUser(null);
    router.push("/");
  };

  return <AuthContext.Provider value={{ user, login, register, logout, isLoading, validateToken }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
