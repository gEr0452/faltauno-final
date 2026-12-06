import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import filtrosReducer from './slices/filtrosSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    filtros: filtrosReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;