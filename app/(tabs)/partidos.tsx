import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, RefreshControl, StyleSheet, Text, TextInput, View, } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import Partidos from "../../components/partidos";
import Estrellas from "../../components/estrellas";
import { API_URL } from "../../config/config";
import { useAppSelector } from "@/store/hooks";

type UsuarioInscrito = {
  id: number;
  nombre: string;
};

type Tarjeta = {
  id: number;
  tarjetaId?: number | null;
  cancha?: string;
  lugar?: string;
  dia?: string;
  hora?: string;
  jugadoresFaltantes?: number;
  usuarioId?: number;
  imagen?: string | { uri: string } | null;
  fechaHora?: string | null;
  posicionFaltante?: string | null;
  inscritos?: UsuarioInscrito[];
};

type TarjetaInscrita = {
  id: number;
  partidoId?: number;
  cancha?: string;
  lugar?: string;
  dia?: string;
  hora?: string;
  jugadoresFaltantes?: number;
  usuario?: string;
  usuarioId?: number;
  fechaHora?: string | null;
};

type Modo = "creados" | "inscritos";
type ModoModalInscritos = "gestionar" | "calificar";

function esPartidoPasado(fechaHora?: string | null): boolean {
  return !!fechaHora && new Date(fechaHora).getTime() < Date.now();
}

export default function PartidosTab() {
  const [modo, setModo] = useState<Modo>("creados");
  const [tarjetas, setTarjetas] = useState<Tarjeta[]>([]);
  const [tarjetasInscritas, setTarjetasInscritas] = useState<TarjetaInscrita[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [modoModalInscritos, setModoModalInscritos] = useState<ModoModalInscritos>("gestionar");
  const [usuariosInscritos, setUsuariosInscritos] = useState<UsuarioInscrito[]>([]);
  const [tarjetaSeleccionada, setTarjetaSeleccionada] = useState<number | null>(null);
  const [partidoSeleccionado, setPartidoSeleccionado] = useState<{ id: number; fechaHora: string | null } | null>(null);
  const [procesandoUsuarioId, setProcesandoUsuarioId] = useState<number | null>(null);
  const [dandoseDeBajaId, setDandoseDeBajaId] = useState<number | null>(null);
  const [calificaciones, setCalificaciones] = useState<Record<number, number>>({});
  const [enviandoResenaId, setEnviandoResenaId] = useState<number | null>(null);
  const [resenasEnviadas, setResenasEnviadas] = useState<Set<number>>(new Set());
  const [searchText, setSearchText] = useState("");
  const router = useRouter();
  const { usuario, isAuthenticated } = useAppSelector((state) => state.auth);

  useEffect(() => {
    if (!isAuthenticated || !usuario) {
      router.replace("/login");
    }
  }, [isAuthenticated, usuario, router]);

  const fetchPartidos = useCallback(async (mostrarLoader = false) => {
    if (!usuario) return;

    try {
      if (mostrarLoader) {
        setLoading(true);
      }

      // Obtener solo los partidos creados por el usuario autenticado
      const res = await fetch(`${API_URL}/usuario/${usuario.id}/partidos`);
      if (!res.ok) {
        throw new Error("No se pudieron obtener los partidos");
      }

      const data = await res.json();

      const mapped = data.map((p: any) => ({
        id: p.id,
        tarjetaId: p.tarjeta?.id ?? null,
        cancha: p.cancha,
        lugar: p.lugar,
        dia: p.dia,
        hora: p.hora,
        jugadoresFaltantes: p.jugadoresFaltantes,
        usuarioId: p.usuarioId,
        imagen: null,
        fechaHora: p.fechaHora ?? null,
        posicionFaltante: p.posicionFaltante ?? null,
        inscritos: (p.tarjeta?.usuarios ?? []).map((usuario: any) => ({
          id: usuario.id,
          nombre: usuario.nombre,
        })),
      }));

      setTarjetas(mapped);
    } catch (err) {
      console.error(err);
      const mensaje = err instanceof Error ? err.message : "Error al obtener los partidos";
      Alert.alert("Error", mensaje);
    } finally {
      if (mostrarLoader) {
        setLoading(false);
      }
      setRefreshing(false);
    }
  }, [usuario]);

  const fetchInscritos = useCallback(async (mostrarLoader = false) => {
    if (!usuario) return;

    try {
      if (mostrarLoader) {
        setLoading(true);
      }

      const res = await fetch(`${API_URL}/usuario/${usuario.id}/tarjetas-inscritas`);
      if (!res.ok) {
        throw new Error("No se pudieron obtener los partidos inscritos");
      }

      const data = await res.json();
      setTarjetasInscritas(data);
    } catch (err) {
      console.error(err);
      const mensaje = err instanceof Error ? err.message : "Error al obtener los partidos inscritos";
      Alert.alert("Error", mensaje);
    } finally {
      if (mostrarLoader) {
        setLoading(false);
      }
      setRefreshing(false);
    }
  }, [usuario]);

  const cargarDatos = useCallback((mostrarLoader = false) => {
    if (modo === "creados") {
      return fetchPartidos(mostrarLoader);
    }
    return fetchInscritos(mostrarLoader);
  }, [modo, fetchPartidos, fetchInscritos]);

  useEffect(() => {
    if (usuario) {
      cargarDatos(true);
    }
  }, [cargarDatos, usuario]);

  // Recargar datos cuando vuelves a esta pantalla
  useFocusEffect(
    useCallback(() => {
      cargarDatos(false);
    }, [cargarDatos])
  );

  // Función para pull-to-refresh
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    cargarDatos(false);
  }, [cargarDatos]);

  const resetEstadoModal = () => {
    setCalificaciones({});
    setResenasEnviadas(new Set());
  };

  const verInscritos = async (tarjetaInfo: Tarjeta) => {
    try {
      if (!tarjetaInfo.tarjetaId) {
        Alert.alert("Info", "No se encontró la tarjeta asociada a este partido");
        return;
      }

      const res = await fetch(`${API_URL}/tarjetas/${tarjetaInfo.tarjetaId}/inscritos`);
      if (!res.ok) {
        throw new Error("No se pudieron obtener los usuarios inscritos");
      }

      const data = await res.json();
      setUsuariosInscritos(data);
      setTarjetaSeleccionada(tarjetaInfo.tarjetaId);
      setPartidoSeleccionado({ id: tarjetaInfo.id, fechaHora: tarjetaInfo.fechaHora ?? null });
      setModoModalInscritos("gestionar");
      resetEstadoModal();
      setModalVisible(true);
    } catch (err) {
      console.error(err);
      const mensaje = err instanceof Error ? err.message : "No se pudieron obtener los usuarios inscritos";
      Alert.alert("Error", mensaje);
    }
  };

  const abrirCalificarInscritos = async (tarjetaInfo: TarjetaInscrita) => {
    if (!usuario || !tarjetaInfo.partidoId) return;

    try {
      const res = await fetch(`${API_URL}/tarjetas/${tarjetaInfo.id}/inscritos`);
      if (!res.ok) {
        throw new Error("No se pudieron obtener los participantes");
      }

      const data: UsuarioInscrito[] = await res.json();
      const personas = [
        ...(tarjetaInfo.usuarioId && tarjetaInfo.usuarioId !== usuario.id
          ? [{ id: tarjetaInfo.usuarioId, nombre: tarjetaInfo.usuario ?? "Creador" }]
          : []),
        ...data.filter((u) => u.id !== usuario.id),
      ];

      setUsuariosInscritos(personas);
      setTarjetaSeleccionada(tarjetaInfo.id);
      setPartidoSeleccionado({ id: tarjetaInfo.partidoId, fechaHora: tarjetaInfo.fechaHora ?? null });
      setModoModalInscritos("calificar");
      resetEstadoModal();
      setModalVisible(true);
    } catch (err) {
      console.error(err);
      const mensaje = err instanceof Error ? err.message : "No se pudieron obtener los participantes";
      Alert.alert("Error", mensaje);
    }
  };

  const enviarResena = async (receptorId: number) => {
    if (!usuario || !partidoSeleccionado) return;

    const calificacion = calificaciones[receptorId] ?? 0;
    if (calificacion < 1) {
      Alert.alert("Info", "Elegí una calificación de 1 a 5 estrellas");
      return;
    }

    try {
      setEnviandoResenaId(receptorId);
      const res = await fetch(`${API_URL}/resenas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          autorId: usuario.id,
          receptorId,
          partidoId: partidoSeleccionado.id,
          calificacion,
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok && res.status !== 409) {
        throw new Error(data?.error ?? "No se pudo enviar la calificación");
      }

      setResenasEnviadas((prev) => new Set(prev).add(receptorId));
      Alert.alert(res.status === 409 ? "Info" : "Listo", data?.error ?? "¡Gracias por calificar!");
    } catch (err) {
      console.error(err);
      const mensaje = err instanceof Error ? err.message : "No se pudo enviar la calificación";
      Alert.alert("Error", mensaje);
    } finally {
      setEnviandoResenaId(null);
    }
  };

  const eliminarPartido = async (partidoId: number) => {
    Alert.alert(
      "Confirmar eliminación",
      "¿Estás seguro de que deseas eliminar este partido? Esta acción no se puede deshacer.",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              const res = await fetch(`${API_URL}/partidos/${partidoId}`, {
                method: "DELETE",
              });

              const data = await res.json().catch(() => null);

              if (!res.ok) {
                throw new Error(data?.error ?? "No se pudo eliminar el partido");
              }

              await fetchPartidos(true);
              Alert.alert("Listo", "Partido eliminado correctamente.");
            } catch (err) {
              console.error(err);
              const mensaje = err instanceof Error ? err.message : "No se pudo eliminar el partido";
              Alert.alert("Error", mensaje);
            }
          },
        },
      ]
    );
  };

  const darDeBajaInscrito = async (usuarioId: number) => {
    if (!tarjetaSeleccionada) return;

    try {
      setProcesandoUsuarioId(usuarioId);
      const res = await fetch(`${API_URL}/tarjetas/${tarjetaSeleccionada}/desinscribir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usuarioId }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(data?.error ?? "No se pudo dar de baja al usuario");
      }

      setUsuariosInscritos((prev) => prev.filter((usuario) => usuario.id !== usuarioId));
      await fetchPartidos();
      Alert.alert("Listo", "Usuario dado de baja correctamente.");
    } catch (err) {
      console.error(err);
      const mensaje = err instanceof Error ? err.message : "No se pudo dar de baja al usuario";
      Alert.alert("Error", mensaje);
    } finally {
      setProcesandoUsuarioId(null);
    }
  };

  const darseDeBaja = async (tarjetaId: number) => {
    if (!usuario) return;

    try {
      setDandoseDeBajaId(tarjetaId);
      const res = await fetch(`${API_URL}/tarjetas/${tarjetaId}/desinscribir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usuarioId: usuario.id }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(data?.error ?? "No se pudo dar de baja del partido");
      }

      await fetchInscritos();
      Alert.alert("Listo", "Te diste de baja del partido.");
    } catch (err) {
      console.error(err);
      const mensaje = err instanceof Error ? err.message : "No se pudo dar de baja del usuario";
      Alert.alert("Error", mensaje);
    } finally {
      setDandoseDeBajaId(null);
    }
  };

  const tarjetasFiltradas = tarjetas.filter((tarjeta) => {
    if (!searchText.trim()) return true;
    const busqueda = searchText.toLowerCase();
    return (
      (tarjeta.cancha ?? "").toLowerCase().includes(busqueda) ||
      (tarjeta.lugar ?? "").toLowerCase().includes(busqueda)
    );
  });

  const tarjetasInscritasFiltradas = tarjetasInscritas.filter((tarjeta) => {
    if (!searchText.trim()) return true;
    const busqueda = searchText.toLowerCase();
    return (
      (tarjeta.cancha ?? "").toLowerCase().includes(busqueda) ||
      (tarjeta.lugar ?? "").toLowerCase().includes(busqueda)
    );
  });

  const partidoModalEsPasado = esPartidoPasado(partidoSeleccionado?.fechaHora ?? null);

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
        <TextInput
          placeholder="Buscar partidos..."
          placeholderTextColor="#666"
          style={styles.searchBar}
          value={searchText}
          onChangeText={setSearchText}
        />
      </View>

      <View style={styles.segmentado}>
        <Pressable
          style={[styles.chip, modo === "creados" && styles.chipActivo]}
          onPress={() => setModo("creados")}
        >
          <Text style={[styles.chipTexto, modo === "creados" && styles.chipTextoActivo]}>
            Creados
          </Text>
        </Pressable>
        <Pressable
          style={[styles.chip, modo === "inscritos" && styles.chipActivo]}
          onPress={() => setModo("inscritos")}
        >
          <Text style={[styles.chipTexto, modo === "inscritos" && styles.chipTextoActivo]}>
            Inscrito
          </Text>
        </Pressable>
      </View>

      {modo === "creados" ? (
        <FlatList
          data={tarjetasFiltradas}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <View style={styles.item}>
              <Partidos
                item={{
                  id: item.id,
                  cancha: item.cancha,
                  lugar: item.lugar,
                  dia: item.dia,
                  hora: item.hora,
                  jugadoresFaltantes: item.jugadoresFaltantes,
                  usuarioId: item.usuarioId,
                  imagen: item.imagen ? { uri: item.imagen } : require("../../assets/images/pelota.png"),
                  posicionFaltante: item.posicionFaltante,
                }}
              />
              <View style={styles.botonesRow}>
                <Pressable
                  style={styles.botonDarBaja}
                  onPress={() => eliminarPartido(item.id)}
                >
                  <Text style={styles.botonTexto}>Eliminar Partido</Text>
                </Pressable>
                <Pressable
                  style={styles.botonVerInscritos}
                  onPress={() => verInscritos(item)}
                >
                  <Text style={styles.botonTexto}>Ver Inscritos</Text>
                </Pressable>
              </View>
            </View>
          )}
          contentContainerStyle={styles.lista}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2e7d32" />
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>No creaste ningún partido todavía</Text>
          }
        />
      ) : (
        <FlatList
          data={tarjetasInscritasFiltradas}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <View style={styles.itemInscrito}>
              <Text style={styles.itemTitulo}>{item.cancha}</Text>
              <Text style={styles.itemInfo}>📍 {item.lugar}</Text>
              <Text style={styles.itemInfo}>📅 {item.dia} 🕐 {item.hora}</Text>
              <Text style={styles.itemInfo}>👥 Jugadores faltantes: {item.jugadoresFaltantes}</Text>
              <Text style={styles.itemInfo}>Creado por: {item.usuario}</Text>
              <View style={styles.botonesRow}>
                <Pressable
                  style={[
                    styles.botonDarBaja,
                    dandoseDeBajaId === item.id && styles.usuarioBajaButtonDisabled,
                  ]}
                  disabled={dandoseDeBajaId === item.id}
                  onPress={() => darseDeBaja(item.id)}
                >
                  <Text style={styles.botonTexto}>
                    {dandoseDeBajaId === item.id ? "Procesando..." : "Darse de baja"}
                  </Text>
                </Pressable>
                {esPartidoPasado(item.fechaHora) && (
                  <Pressable
                    style={styles.botonVerInscritos}
                    onPress={() => abrirCalificarInscritos(item)}
                  >
                    <Text style={styles.botonTexto}>Calificar</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}
          contentContainerStyle={styles.lista}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2e7d32" />
          }
          ListEmptyComponent={
            <Text style={styles.emptyText}>No estás inscripto en ningún partido todavía</Text>
          }
        />
      )}

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalFondo}>
          <View style={styles.modalContenido}>
            <Text style={styles.modalTitulo}>
              {modoModalInscritos === "gestionar"
                ? `Usuarios Inscritos (${usuariosInscritos.length})`
                : "Calificar participantes"}
            </Text>
            {!partidoModalEsPasado && (
              <Text style={styles.avisoCalificar}>
                Vas a poder calificar a los jugadores una vez que el partido haya pasado.
              </Text>
            )}
            {usuariosInscritos.length > 0 ? (
              usuariosInscritos.map((persona) => {
                const yaCalificado = resenasEnviadas.has(persona.id);
                return (
                  <View key={persona.id} style={styles.usuarioBloque}>
                    <View style={styles.usuarioRow}>
                      <Text style={styles.usuarioTexto}>{persona.nombre}</Text>
                      {modoModalInscritos === "gestionar" && (
                        <Pressable
                          style={[
                            styles.usuarioBajaButton,
                            procesandoUsuarioId === persona.id && styles.usuarioBajaButtonDisabled,
                          ]}
                          disabled={procesandoUsuarioId === persona.id}
                          onPress={() => darDeBajaInscrito(persona.id)}
                        >
                          <Text style={styles.usuarioBajaTexto}>
                            {procesandoUsuarioId === persona.id ? "Procesando..." : "Dar de baja"}
                          </Text>
                        </Pressable>
                      )}
                    </View>
                    {partidoModalEsPasado && (
                      yaCalificado ? (
                        <Text style={styles.yaCalificadoTexto}>✓ Ya calificado</Text>
                      ) : (
                        <View style={styles.calificarFila}>
                          <Estrellas
                            value={calificaciones[persona.id] ?? 0}
                            onChange={(valor) =>
                              setCalificaciones((prev) => ({ ...prev, [persona.id]: valor }))
                            }
                            size={18}
                          />
                          <Pressable
                            style={styles.botonCalificar}
                            disabled={enviandoResenaId === persona.id}
                            onPress={() => enviarResena(persona.id)}
                          >
                            <Text style={styles.botonCalificarTexto}>
                              {enviandoResenaId === persona.id ? "Enviando..." : "Calificar"}
                            </Text>
                          </Pressable>
                        </View>
                      )
                    )}
                  </View>
                );
              })
            ) : (
              <Text style={{ textAlign: "center", color: "#666" }}>
                No hay usuarios inscritos aún
              </Text>
            )}
            <Pressable
              style={styles.botonCerrarModal}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.botonTexto}>Cerrar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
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
    height: 150, // 👈 aumenté de 90 a 150 (podés ajustar)
    justifyContent: "flex-end", // baja el buscador dentro del área verde
  },
  searchBar: {
    backgroundColor: "#fff",
    borderRadius: 20,
    paddingHorizontal: 17,
    paddingVertical: 5,
    fontSize: 14,
  },
  segmentado: {
    flexDirection: "row",
    paddingHorizontal: 10,
    paddingTop: 10,
    gap: 10,
  },
  chip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#2e7d32",
    alignItems: "center",
  },
  chipActivo: {
    backgroundColor: "#2e7d32",
  },
  chipTexto: {
    color: "#2e7d32",
    fontWeight: "600",
    fontSize: 14,
  },
  chipTextoActivo: {
    color: "#fff",
  },
  titulo: {
    fontWeight: "bold",
    fontSize: 20,
    padding: 10,
  },
  lista: {
    paddingHorizontal: 10,
    paddingBottom: 20,
    paddingTop: 10,
  },
  item: {
    marginBottom: 15,
  },
  itemInscrito: {
    marginBottom: 15,
    padding: 12,
    backgroundColor: "#f9f9f9",
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: "#2e7d32",
  },
  itemTitulo: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#2e7d32",
    marginBottom: 6,
  },
  itemInfo: {
    fontSize: 14,
    marginVertical: 2,
    color: "#555",
  },
  emptyText: {
    textAlign: "center",
    color: "#666",
    marginTop: 50,
    fontSize: 16,
  },
  botonesRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  botonDarBaja: {
    backgroundColor: "#c62828",
    padding: 10,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 5,
    flex: 1,
    marginRight: 5,
  },
  botonVerInscritos: {
    backgroundColor: "#2e7d32",
    padding: 10,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 5,
    flex: 1,
    marginLeft: 5,
  },
  botonTexto: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 14,
  },
  modalFondo: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContenido: {
    backgroundColor: "#fff",
    borderRadius: 15,
    padding: 20,
    width: "85%",
    maxHeight: "80%",
  },
  modalTitulo: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#2e7d32",
    marginBottom: 15,
    textAlign: "center",
  },
  avisoCalificar: {
    fontSize: 12,
    color: "#666",
    fontStyle: "italic",
    textAlign: "center",
    marginBottom: 10,
  },
  usuarioBloque: {
    marginVertical: 6,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  usuarioTexto: {
    fontSize: 16,
    marginVertical: 5,
  },
  usuarioRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  usuarioBajaButton: {
    backgroundColor: "#c62828",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  usuarioBajaButtonDisabled: {
    opacity: 0.6,
  },
  usuarioBajaTexto: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 12,
  },
  calificarFila: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  botonCalificar: {
    backgroundColor: "#2e7d32",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  botonCalificarTexto: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 12,
  },
  yaCalificadoTexto: {
    color: "#2e7d32",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  botonCerrarModal: {
    backgroundColor: "#2e7d32",
    padding: 10,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 15,
  },
});
