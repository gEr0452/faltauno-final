import Constants from "expo-constants";
import { avisarSesionVencida, getToken } from "./sesion";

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

export async function apiFetch(ruta: string, opciones: RequestInit = {}): Promise<Response> {
  const token = getToken();
  const respuesta = await fetch(`${API_URL}${ruta}`, {
    ...opciones,
    headers: {
      ...((opciones.headers as Record<string, string> | undefined) ?? {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (respuesta.status === 401 && token) {
    avisarSesionVencida();
  }
  return respuesta;
}