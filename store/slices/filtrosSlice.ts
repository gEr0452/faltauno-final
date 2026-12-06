import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { logoutAsync } from './authSlice';

export interface FiltrosGuardados {
  lugar: string;
  posiciones: string[];
  horario: string | null;
}

interface FiltrosState extends FiltrosGuardados {
  cargados: boolean; // true cuando ya se leyeron los filtros guardados en el celular
}

const initialState: FiltrosState = {
  lugar: '',
  posiciones: [],
  horario: null,
  cargados: false,
};

const CLAVE_STORAGE = 'filtrosHome';

// Guardar los filtros en el celular para que sigan al cerrar y abrir la app
export const guardarFiltros = async (filtros: FiltrosGuardados) => {
  try {
    const json = JSON.stringify(filtros);
    if (Platform.OS === 'web') {
      localStorage.setItem(CLAVE_STORAGE, json);
    } else {
      await SecureStore.setItemAsync(CLAVE_STORAGE, json);
    }
  } catch (error) {
    console.error('Error al guardar filtros:', error);
  }
};

// Leer los filtros guardados al abrir la app
export const cargarFiltrosAsync = createAsyncThunk('filtros/cargar', async () => {
  const json = Platform.OS === 'web'
    ? localStorage.getItem(CLAVE_STORAGE)
    : await SecureStore.getItemAsync(CLAVE_STORAGE);
  return json ? (JSON.parse(json) as FiltrosGuardados) : null;
});

const filtrosSlice = createSlice({
  name: 'filtros',
  initialState,
  reducers: {
    setLugar: (state, action: PayloadAction<string>) => {
      state.lugar = action.payload;
    },
    // Agrega la posición si no estaba, o la saca si ya estaba (selección múltiple)
    togglePosicion: (state, action: PayloadAction<string>) => {
      const posicion = action.payload;
      state.posiciones = state.posiciones.includes(posicion)
        ? state.posiciones.filter((p) => p !== posicion)
        : [...state.posiciones, posicion];
    },
    // Selección única: tocar el mismo horario lo desactiva
    toggleHorario: (state, action: PayloadAction<string>) => {
      state.horario = state.horario === action.payload ? null : action.payload;
    },
    limpiarFiltros: (state) => {
      state.lugar = '';
      state.posiciones = [];
      state.horario = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(cargarFiltrosAsync.fulfilled, (state, action) => {
        if (action.payload) {
          state.lugar = action.payload.lugar ?? '';
          state.posiciones = action.payload.posiciones ?? [];
          state.horario = action.payload.horario ?? null;
        }
        state.cargados = true;
      })
      .addCase(cargarFiltrosAsync.rejected, (state) => {
        state.cargados = true; // si falla la lectura, se arranca sin filtros
      })
      // Al cerrar sesión se limpian los filtros (el próximo usuario arranca de cero)
      .addCase(logoutAsync.fulfilled, () => ({ ...initialState, cargados: true }));
  },
});

export const { setLugar, togglePosicion, toggleHorario, limpiarFiltros } = filtrosSlice.actions;
export default filtrosSlice.reducer;
