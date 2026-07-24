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
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [posicionFiltro, setPosicionFiltro] = useState<string | null>(null);
  const [horarioFiltro, setHorarioFiltro] = useState<string | null>(null);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const filtrosActivos = (searchText.trim() ? 1 : 0) + (posicionFiltro ? 1 : 0) + (horarioFiltro ? 1 : 0);
  const router = useRouter();
  const { usuario, isAuthenticated } = useAppSelector((state) => state.auth);
  const cargandoRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || !usuario) {
      router.replace("/login");
    }
  }, [isAuthenticated, usuario, router]);

  const fetchTarjetas = useCallback(async (paginaAPedir: number, { mostrarLoader = false, reemplazar = false } = {}) => {
    if (cargandoRef.current) return;
    cargandoRef.current = true;

    try {
      if (mostrarLoader) {
        setLoading(true);
      }

      const params = new URLSearchParams({ page: String(paginaAPedir), limit: String(PAGE_SIZE) });
      if (searchText.trim()) params.set("lugar", searchText.trim());
      if (posicionFiltro) params.set("posicion", posicionFiltro);
      if (horarioFiltro) params.set("horario", horarioFiltro);

      const res = await fetch(`${API_URL}/tarjetas?${params.toString()}`);
      const data = await res.json();

      setTarjetas((prev) => (reemplazar ? data.items : [...prev, ...data.items]));
      setTotal(data.total);
      setPage(data.page);
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "No se pudieron obtener los partidos");
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
      cargandoRef.current = false;
    }
  }, [searchText, posicionFiltro, horarioFiltro]);

  // Cargar (o recargar) desde la página 1 cuando cambian los filtros
  useEffect(() => {
    const timeout = setTimeout(() => {
      fetchTarjetas(1, { mostrarLoader: true, reemplazar: true });
    }, 300);
    return () => clearTimeout(timeout);
  }, [fetchTarjetas]);

  // Recargar datos cuando vuelves a esta pantalla
  useFocusEffect(
    useCallback(() => {
      fetchTarjetas(1, { reemplazar: true });
    }, [fetchTarjetas])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchTarjetas(1, { reemplazar: true });
  }, [fetchTarjetas]);

  const cargarSiguientePagina = useCallback(() => {
    if (loadingMore || tarjetas.length >= total) return;
    setLoadingMore(true);
    fetchTarjetas(page + 1, {});
  }, [loadingMore, tarjetas.length, total, page, fetchTarjetas]);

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

      await fetchTarjetas(1, { reemplazar: true });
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

      await fetchTarjetas(1, { reemplazar: true });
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
        <ActivityIndicator size="large" color="#2e7d32" />
        <Text>Cargando partidos...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitulo}>Buscar partidos</Text>
      </View>

      <Pressable style={styles.filtrosToggle} onPress={() => setMostrarFiltros((actual) => !actual)}>
        <Text style={styles.filtrosToggleTexto}>
          Filtros{filtrosActivos > 0 ? ` (${filtrosActivos})` : ""} {mostrarFiltros ? "▲" : "▼"}
        </Text>
      </Pressable>

      {mostrarFiltros && (
        <>
          <Text style={styles.filtroLabel}>Ubicación</Text>
          <TextInput
            placeholder="Buscar por lugar..."
            placeholderTextColor="#666"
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
          />
        )}
        contentContainerStyle={styles.lista}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2e7d32" />
        }
        onEndReached={cargarSiguientePagina}
        onEndReachedThreshold={0.4}
        ListFooterComponent={loadingMore ? <ActivityIndicator color="#2e7d32" style={{ marginVertical: 10 }} /> : null}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {searchText || posicionFiltro || horarioFiltro ? "No se encontraron partidos" : "No hay partidos disponibles"}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  header: {
    backgroundColor: "#2e7d32",
    padding: 20,
    justifyContent: "center",
  },
  headerTitulo: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "bold",
  },
  searchBar: {
    backgroundColor: "#f2f2f2",
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 6,
    fontSize: 14,
    marginHorizontal: 10,
  },
  filtrosToggle: {
    paddingHorizontal: 10,
    paddingTop: 10,
  },
  filtrosToggleTexto: {
    color: "#2e7d32",
    fontWeight: "600",
    fontSize: 13,
  },
  filtroLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#555",
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 4,
  },
  filtrosFila: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 10,
    paddingTop: 8,
  },
  chip: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#2e7d32",
  },
  chipActivo: {
    backgroundColor: "#2e7d32",
  },
  chipTexto: {
    color: "#2e7d32",
    fontSize: 12,
    fontWeight: "600",
  },
  chipTextoActivo: {
    color: "#fff",
  },
  lista: {
    paddingHorizontal: 10,
    paddingBottom: 20,
    paddingTop: 10,
  },
  emptyText: {
    textAlign: "center",
    color: "#666",
    marginTop: 50,
    fontSize: 16,
  },
});
