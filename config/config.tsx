import Constants from "expo-constants";

const PUERTO_BACKEND = 3000;

// IP de respaldo por si no se puede detectar la del servidor de Expo (poco probable)
const IP_RESPALDO = "192.168.1.8";

function resolverApiUrl(): string {
  const hostUri = Constants.expoConfig?.hostUri ?? (Constants as any).manifest2?.extra?.expoGo?.debuggerHost;
  const host = hostUri?.split(":")[0];
  return `http://${host ?? IP_RESPALDO}:${PUERTO_BACKEND}`;
}

export const API_URL = resolverApiUrl();


export function urlImagen(ruta?: string | null): string | undefined {
  if (!ruta) return undefined;
  return ruta.startsWith("/") ? `${API_URL}${ruta}` : ruta;
}