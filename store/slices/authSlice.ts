import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { apiFetch } from '../../config/config';
import { setToken } from '../../config/sesion';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export interface Usuario {
  id: number;
  nombre: string;
  correo: string;
  diasDisponibles?: string;
  horariosDisponibles?: string;
  barriosPreferidos?: string;
  imagen?: string | null;
}

interface AuthState {
  usuario: Usuario | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  usuario: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
};

// Guardar usuario en almacenamiento seguro
const saveUserToStorage = async (usuario: Usuario) => {
  try {
    const usuarioJson = JSON.stringify(usuario);
    if (Platform.OS === 'web') {
      localStorage.setItem('usuario', usuarioJson);
    } else {
      await SecureStore.setItemAsync('usuario', usuarioJson);
    }
  } catch (error) {
    console.error('Error al guardar usuario:', error);
  }
};

// Cargar usuario del almacenamiento
const loadUserFromStorage = async (): Promise<Usuario | null> => {
  try {
    let usuarioJson: string | null = null;
    if (Platform.OS === 'web') {
      usuarioJson = localStorage.getItem('usuario');
    } else {
      usuarioJson = await SecureStore.getItemAsync('usuario');
    }
    return usuarioJson ? JSON.parse(usuarioJson) : null;
  } catch (error) {
    console.error('Error al cargar usuario:', error);
    return null;
  }
};

// Eliminar usuario del almacenamiento
const removeUserFromStorage = async () => {
  try {
    if (Platform.OS === 'web') {
      localStorage.removeItem('usuario');
    } else {
      await SecureStore.deleteItemAsync('usuario');
    }
  } catch (error) {
    console.error('Error al eliminar usuario:', error);
  }
};

// Guardar, leer y borrar el token de sesión (JWT) en almacenamiento seguro
const CLAVE_TOKEN = 'token';

const saveTokenToStorage = async (token: string) => {
  if (Platform.OS === 'web') {
    localStorage.setItem(CLAVE_TOKEN, token);
  } else {
    await SecureStore.setItemAsync(CLAVE_TOKEN, token);
  }
};

const loadTokenFromStorage = async (): Promise<string | null> => {
  return Platform.OS === 'web' ? localStorage.getItem(CLAVE_TOKEN) : await SecureStore.getItemAsync(CLAVE_TOKEN);
};

const removeTokenFromStorage = async () => {
  if (Platform.OS === 'web') {
    localStorage.removeItem(CLAVE_TOKEN);
  } else {
    await SecureStore.deleteItemAsync(CLAVE_TOKEN);
  }
};

// Async thunk para login
export const loginAsync = createAsyncThunk(
  'auth/login',
  async ({ correo, password }: { correo: string; password: string }, { rejectWithValue }) => {
    try {
      const response = await apiFetch('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ correo, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        return rejectWithValue(data.error || 'Error al iniciar sesión');
      }

      // El back devuelve el usuario y el token de sesión
      setToken(data.token);
      await saveTokenToStorage(data.token);
      await saveUserToStorage(data.usuario);
      return data.usuario;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Error al iniciar sesión');
    }
  }
);

// Async thunk para registro
export const registerAsync = createAsyncThunk(
  'auth/register',
  async ({ nombre, correo, password }: { nombre: string; correo: string; password: string }, { rejectWithValue }) => {
    try {
      const response = await apiFetch('/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre, correo, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        return rejectWithValue(data.error || 'Error al registrar usuario');
      }

      setToken(data.token);
      await saveTokenToStorage(data.token);
      await saveUserToStorage(data.usuario);
      return data.usuario;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Error al registrar usuario');
    }
  }
);

// Async thunk para cargar usuario guardado
export const loadUserAsync = createAsyncThunk(
  'auth/loadUser',
  async (_, { rejectWithValue }) => {
    try {
      const usuario = await loadUserFromStorage();
      const token = await loadTokenFromStorage();
      // Sin token no hay sesión válida (por ejemplo, una sesión guardada antes de usar JWT)
      if (!usuario || !token) {
        return rejectWithValue('No hay sesión guardada');
      }
      setToken(token);
      return usuario;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Error al cargar usuario');
    }
  }
);

// Async thunk para actualizar la foto de perfil
export const actualizarImagenAsync = createAsyncThunk(
  'auth/actualizarImagen',
  async ({ usuarioId, uri }: { usuarioId: number; uri: string }, { rejectWithValue }) => {
    try {
      // Se manda el archivo (multipart/form-data), no el base64 dentro del JSON
      const formData = new FormData();
      if (Platform.OS === 'web') {
        const blob = await (await fetch(uri)).blob();
        formData.append('imagen', blob, 'perfil.jpg');
      } else {
        formData.append('imagen', { uri, name: 'perfil.jpg', type: 'image/jpeg' } as any);
      }

      // Sin header Content-Type: fetch lo arma solo con el "boundary" del multipart
      const response = await apiFetch(`/usuario/${usuarioId}/imagen`, {
        method: 'PUT',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        return rejectWithValue(data.error || 'Error al actualizar la foto de perfil');
      }

      await saveUserToStorage(data);
      return data as Usuario;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Error al actualizar la foto de perfil');
    }
  }
);

// Async thunk para actualizar las preferencias
export const actualizarPreferenciasAsync = createAsyncThunk(
  'auth/actualizarPreferencias',
  async (
    { usuarioId, diasDisponibles, horariosDisponibles, barriosPreferidos }: {
      usuarioId: number;
      diasDisponibles: string;
      horariosDisponibles: string;
      barriosPreferidos: string;
    },
    { rejectWithValue }
  ) => {
    try {
      const response = await apiFetch(`/usuario/${usuarioId}/preferencias`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ diasDisponibles, horariosDisponibles, barriosPreferidos }),
      });

      const data = await response.json();

      if (!response.ok) {
        return rejectWithValue(data.error || 'Error al actualizar preferencias');
      }

      await saveUserToStorage(data);
      return data as Usuario;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Error al actualizar preferencias');
    }
  }
);

// Async thunk para logout
export const logoutAsync = createAsyncThunk(
  'auth/logout',
  async (_, { rejectWithValue }) => {
    try {
      setToken(null);
      await removeTokenFromStorage();
      await removeUserFromStorage();
      return true;
    } catch (error: any) {
      return rejectWithValue(error.message || 'Error al cerrar sesión');
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // Login
    builder
      .addCase(loginAsync.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(loginAsync.fulfilled, (state, action: PayloadAction<Usuario>) => {
        state.isLoading = false;
        state.usuario = action.payload;
        state.isAuthenticated = true;
        state.error = null;
      })
      .addCase(loginAsync.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.isAuthenticated = false;
        state.usuario = null;
      });

    // Register
    builder
      .addCase(registerAsync.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(registerAsync.fulfilled, (state, action: PayloadAction<Usuario>) => {
        state.isLoading = false;
        state.usuario = action.payload;
        state.isAuthenticated = true;
        state.error = null;
      })
      .addCase(registerAsync.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.isAuthenticated = false;
        state.usuario = null;
      });

    // Load User
    builder
      .addCase(loadUserAsync.fulfilled, (state, action: PayloadAction<Usuario>) => {
        state.usuario = action.payload;
        state.isAuthenticated = true;
      })
      .addCase(loadUserAsync.rejected, (state) => {
        state.usuario = null;
        state.isAuthenticated = false;
      });

    // Actualizar imagen
    builder
      .addCase(actualizarImagenAsync.fulfilled, (state, action: PayloadAction<Usuario>) => {
        state.usuario = action.payload;
      });

    // Actualizar preferencias
    builder
      .addCase(actualizarPreferenciasAsync.fulfilled, (state, action: PayloadAction<Usuario>) => {
        state.usuario = action.payload;
      });

    // Logout
    builder
      .addCase(logoutAsync.fulfilled, (state) => {
        state.usuario = null;
        state.isAuthenticated = false;
        state.error = null;
      });
  },
});

export const { clearError } = authSlice.actions;
export default authSlice.reducer;