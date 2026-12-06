import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { Provider } from 'react-redux';
import { useAppDispatch } from '@/store/hooks';
import { store } from '@/store/store';
import { useEffect } from 'react';
import { loadUserAsync, logoutAsync } from '@/store/slices/authSlice';
import { setAlVencerSesion } from '@/config/sesion';
import { LogBox } from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme';

LogBox.ignoreAllLogs();

export const unstable_settings = {
  initialRouteName: 'index',
};

function AppContent() {
  const colorScheme = useColorScheme();
  const dispatch = useAppDispatch();

  useEffect(() => {
    // Si el back responde 401 (token vencido o inválido), se cierra la sesión
    // y las pantallas redirigen solas al login
    setAlVencerSesion(() => dispatch(logoutAsync()));
    dispatch(loadUserAsync());
    return () => setAlVencerSesion(null);
  }, [dispatch]);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="signup" options={{ headerShown: false }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
      </Stack>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <Provider store={store}>
      <AppContent />
    </Provider>
  );
}