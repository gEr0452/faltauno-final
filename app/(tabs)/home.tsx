import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import Tarjeta from "../../components/tarjeta";
import { API_URL } from "../../config/config";
import { useAppSelector } from "@/store/hooks";
import { colors, radius, spacing, shadow, typography } from "@/constants/faltauno-theme";
import { useDebounce } from "@/hooks/use-debounce";

type UsuarioInscrito = {
  id: number;
  nombre: string;
};

type TarjetaType = {
  id: number;
  nombre: string;
  direccion: string;
  jugadores: number;
  fecha: string;
  image?: string;
  usuario: string;
  usuarioId: number;
  usuarioImagen?: string | null;
  latitud?: number | null;
  longitud?: number | null;
  posicionFaltante?: string | null;
  inscritos?: UsuarioInscrito[];
};

function tokenizarPreferencia(texto?: string): string[] {
  return (texto ?? "")
    .toLowerCase()
    .split(/,|\/| y /i)
    .map((token) => token.trim())
    .filter((token) => token.length > 2);
}

function coincideConPreferencias(
  item: TarjetaType,
  usuario: { barriosPreferidos?: string; diasDisponibles?: string } | null | undefined
): boolean {
  if (!usuario) return false;

  const barrios = tokenizarPreferencia(usuario.barriosPreferidos);
  const dias = tokenizarPreferencia(usuario.diasDisponibles);
  const direccion = item.direccion?.toLowerCase() ?? "";
  const fecha = item.fecha?.toLowerCase() ?? "";

  return barrios.some((barrio) => direccion.includes(barrio)) || dias.some((dia) => fecha.includes(dia));
}

const POSICIONES = ["arquero", "defensor", "mediocampista", "delantero"] as const;
const HORARIOS = [
  { valor: "manana", etiqueta: "Mañana" },
  { valor: "tarde", etiqueta: "Tarde" },
  { valor: "noche", etiqueta: "Noche" },
] as const;

const PAGE_SIZE = 10;

export default function Home() {
  const [tarjetas, setTarjetas] = useState<TarjetaType[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true); // solo la primera carga (pantalla completa)
  const [buscando, setBuscando] = useState(false); // al cambiar filtros (loader chico, no tapa nada)
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [posicionFiltro, setPosicionFiltro] = useState<string | null>(null);
  const [horarioFiltro, setHorarioFiltro] = useState<string | null>(null);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const filtrosActivos = (searchText.trim() ? 1 : 0) + (posicionFiltro ? 1 : 0) + (horarioFiltro ? 1 : 0);
  const router = useRouter();
  const { usuario, isAuthenticated } = useAppSelector((state) => state.auth);

  // El texto se manda al backend recién cuando el usuario deja de escribir 400ms
  const lugarDebounced = useDebounce(searchText.trim(), 400);

  // Pedido en curso: si llega uno nuevo, se cancela el anterior (siempre gana el último)
  const pedidoActualRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !usuario) {
      router.replace("/login");
    }
  }, [isAuthenticated, usuario, router]);

  const fetchTarjetas = useCallback(async (paginaAPedir: number, reemplazar: boolean) => {
    pedidoActualRef.current?.abort();
    const controller = new AbortController();
    pedidoActualRef.current = controller;

    try {
      const params = new URLSearchParams({ page: String(paginaAPedir), limit: String(PAGE_SIZE) });
      if (lugarDebounced) params.set("lugar", lugarDebounced);
      if (posicionFiltro) params.set("posicion", posicionFiltro);
      if (horarioFiltro) params.set("horario", horarioFiltro);

      const res = await fetch(`${API_URL}/tarjetas?${params.toString()}`, { signal: controller.signal });
      if (!res.ok) {
        throw new Error("No se pudieron obtener los partidos");
      }
      const data = await res.json();

      setTarjetas((prev) => (reemplazar ? data.items : [...prev, ...data.items]));
      setTotal(data.total);
      setPage(data.page);
    } catch (err) {
      // Un pedido cancelado porque llegó otro más nuevo no es un error
      if ((err as any)?.name === "AbortError") return;
      console.error(err);
      Alert.alert("Error", "No se pudieron obtener los partidos");
    } finally {
      // Solo el pedido más reciente apaga los loaders
      if (pedidoActualRef.current === controller) {
        setLoading(false);
        setBuscando(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    }
  }, [lugarDebounced, posicionFiltro, horarioFiltro]);

  // Recargar desde la página 1 cuando cambian los filtros (el texto ya viene con debounce)
  useEffect(() => {
    setBuscando(true);
    fetchTarjetas(1, true);
  }, [fetchTarjetas]);

  // Referencia a la última versión de fetchTarjetas, para usarla al volver a la pantalla
  // sin que el foco se dispare de nuevo cada vez que cambia un filtro
  const fetchTarjetasRef = useRef(fetchTarjetas);
  useEffect(() => {
    fetchTarjetasRef.current = fetchTarjetas;
  }, [fetchTarjetas]);

  // Recargar datos cuando volvés a esta pantalla (la primera vez ya carga el efecto de arriba)
  const primerFocoRef = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (primerFocoRef.current) {
        primerFocoRef.current = false;
        return;
      }
      fetchTarjetasRef.current(1, true);
    }, [])
  );

  // Cancelar el pedido pendiente si se desmonta la pantalla
  useEffect(() => {
    return () => pedidoActualRef.current?.abort();
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchTarjetas(1, true);
  }, [fetchTarjetas]);

  const cargarSiguientePagina = useCallback(() => {
    if (loadingMore || buscando || refreshing || tarjetas.length >= total) return;
    setLoadingMore(true);
    fetchTarjetas(page + 1, false);
    }, [loadingMore, buscando, refreshing, tarjetas.length, total, page, fetchTarjetas]);
  
  const inscribirse = async (tarjetaId: number) => {
    if (!usuario) return;

    const tarjeta = tarjetas.find(t => t.id === tarjetaId);
    if (tarjeta && tarjeta.usuarioId === usuario.id) {
      return;
    }

    try {
      const res = await fetch(`${API_URL}/tarjetas/${tarjetaId}/inscribir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usuarioId: usuario.id }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        if (data?.error && data.error.includes("creaste")) {
          return;
        }
        throw new Error(data?.error ?? "Error al inscribirse al partido");
      }

      await fetchTarjetas(1, true);
      Alert.alert("¡Listo!", "Te has inscrito al partido.");
    } catch (err) {
      if (err instanceof Error && err.message.includes("creaste")) {
        return;
      }
      console.error(err);
      const mensaje = err instanceof Error ? err.message : "No se pudo inscribir al usuario";
      Alert.alert("Error", mensaje);
    }
  };

  const darseDeBaja = async (tarjetaId: number) => {
    if (!usuario) return;

    try {
      const res = await fetch(`${API_URL}/tarjetas/${tarjetaId}/desinscribir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usuarioId: usuario.id }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(data?.error ?? "Error al darse de baja del partido");
      }

      await fetchTarjetas(1, true);
      Alert.alert("Listo", "Te diste de baja del partido.");
    } catch (err) {
      console.error(err);
      const mensaje = err instanceof Error ? err.message : "No se pudo dar de baja al usuario";
      Alert.alert("Error", mensaje);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.cargandoTexto}>Cargando partidos...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitulo}>Buscar partidos</Text>
        <Text style={styles.headerSubtitulo}>Encontrá tu próximo partido</Text>
      </View>

      <Pressable style={({ pressed }) => [styles.filtrosToggle, pressed && styles.pressed]} onPress={() => setMostrarFiltros((actual) => !actual)}>
        <Text style={styles.filtrosToggleTexto}>
          Filtros{filtrosActivos > 0 ? ` (${filtrosActivos})` : ""} {mostrarFiltros ? "▲" : "▼"}
        </Text>
      </Pressable>

      {buscando && <ActivityIndicator size="small" color={colors.primary} style={styles.buscandoIndicador} />}

      {mostrarFiltros && (
        <>
          <Text style={styles.filtroLabel}>Ubicación</Text>
          <TextInput
            placeholder="Buscar por lugar..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchBar}
            value={searchText}
            onChangeText={setSearchText}
          />

          <Text style={styles.filtroLabel}>Posición</Text>
          <View style={styles.filtrosFila}>
            {POSICIONES.map((posicion) => (
              <Pressable
                key={posicion}
                style={[styles.chip, posicionFiltro === posicion && styles.chipActivo]}
                onPress={() => setPosicionFiltro((actual) => (actual === posicion ? null : posicion))}
              >
                <Text style={[styles.chipTexto, posicionFiltro === posicion && styles.chipTextoActivo]}>
                  {posicion}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.filtroLabel}>Horario</Text>
          <View style={styles.filtrosFila}>
            {HORARIOS.map(({ valor, etiqueta }) => (
              <Pressable
                key={valor}
                style={[styles.chip, horarioFiltro === valor && styles.chipActivo]}
                onPress={() => setHorarioFiltro((actual) => (actual === valor ? null : valor))}
              >
                <Text style={[styles.chipTexto, horarioFiltro === valor && styles.chipTextoActivo]}>
                  {etiqueta}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      )}

      <FlatList
        data={tarjetas}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <Tarjeta
            item={item}
            onInscribirse={inscribirse}
            onDarseDeBaja={darseDeBaja}
            currentUserId={usuario?.id}
            coincideConPreferencias={coincideConPreferencias(item, usuario)}
          />
        )}
        contentContainerStyle={styles.lista}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        onEndReached={cargarSiguientePagina}
        onEndReachedThreshold={0.4}
        ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.primary} style={{ marginVertical: 10 }} /> : null}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          buscando ? null : (
            <Text style={styles.emptyText}>
              {searchText || posicionFiltro || horarioFiltro ? "No se encontraron partidos" : "No hay partidos disponibles"}
            </Text>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
  },
  headerTitulo: {
    ...typography.h1,
    fontSize: 24,
  },
  headerSubtitulo: {
    ...typography.body,
    color: colors.textMuted,
    marginTop: 2,
  },
  cargandoTexto: {
    ...typography.body,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  searchBar: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontSize: 14,
    marginHorizontal: spacing.lg,
    color: colors.text,
  },
  filtrosToggle: {
    alignSelf: "flex-start",
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    marginHorizontal: spacing.lg,
    marginTop: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  pressed: {
    opacity: 0.7,
  },
    buscandoIndicador: {
    marginTop: spacing.sm,
  },
  filtrosToggleTexto: {
    color: colors.primaryDark,
    fontWeight: "700",
    fontSize: 13,
  },
  filtroLabel: {
    ...typography.caption,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  filtrosFila: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  chip: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActivo: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipTexto: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "600",
  },
  chipTextoActivo: {
    color: colors.white,
  },
  lista: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    paddingTop: spacing.md,
  },
  emptyText: {
    textAlign: "center",
    color: colors.textMuted,
    marginTop: 60,
    fontSize: 15,
  },
});
