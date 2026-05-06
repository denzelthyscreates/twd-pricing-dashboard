import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as AuthSession from "expo-auth-session";
import * as Google from "expo-auth-session/providers/google";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { Config, GMAIL_SCOPES } from "@/constants/config";

WebBrowser.maybeCompleteAuthSession();

const ACCESS_TOKEN_KEY = "twd_google_access_token";
const USER_INFO_KEY = "twd_user_info";

export interface UserInfo {
  email: string;
  name: string;
  picture?: string;
}

interface AuthContextType {
  accessToken: string | null;
  userInfo: UserInfo | null;
  isLoading: boolean;
  isSigningIn: boolean;
  signIn: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  accessToken: null,
  userInfo: null,
  isLoading: true,
  isSigningIn: false,
  signIn: () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [request, response, promptAsync] = Google.useAuthRequest({
    androidClientId: Config.googleClientIdAndroid,
    iosClientId: Config.googleClientIdIos,
    webClientId: Config.googleClientIdWeb,
    scopes: GMAIL_SCOPES,
    responseType: AuthSession.ResponseType.Token,
  });

  useEffect(() => {
    loadStoredAuth();
  }, []);

  useEffect(() => {
    if (response?.type === "success") {
      const token = response.authentication?.accessToken;
      if (token) {
        handleNewToken(token);
      }
    }
  }, [response]);

  async function loadStoredAuth() {
    try {
      const [storedToken, storedUser] = await Promise.all([
        SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
        SecureStore.getItemAsync(USER_INFO_KEY),
      ]);
      if (storedToken) {
        setAccessToken(storedToken);
      }
      if (storedUser) {
        setUserInfo(JSON.parse(storedUser));
      }
    } catch {
      // Ignore storage errors on first run
    } finally {
      setIsLoading(false);
    }
  }

  async function handleNewToken(token: string) {
    setAccessToken(token);
    await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, token);
    try {
      const res = await fetch("https://www.googleapis.com/userinfo/v2/me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        const info: UserInfo = {
          email: data.email,
          name: data.name,
          picture: data.picture,
        };
        setUserInfo(info);
        await SecureStore.setItemAsync(USER_INFO_KEY, JSON.stringify(info));
      }
    } catch {
      // Non-fatal
    }
  }

  const signIn = useCallback(() => {
    promptAsync();
  }, [promptAsync]);

  const signOut = useCallback(async () => {
    setAccessToken(null);
    setUserInfo(null);
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
      SecureStore.deleteItemAsync(USER_INFO_KEY),
    ]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        accessToken,
        userInfo,
        isLoading,
        isSigningIn: request?.state === "requesting",
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
