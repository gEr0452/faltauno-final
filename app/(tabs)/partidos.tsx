import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import Partidos from "../../components/partidos";
import Estrellas from "../../components/estrellas";
import { apiFetch } from "../../config/config";
import { useAppSelector } from "@/store/hooks";
import { colors, radius, spacing, shadow, typography } from "@/constants/faltauno-theme";

type UsuarioInscrito = {
  id: number;
  nombre: string;
  promedio?: number;
  totalResenas?: number;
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
  posicionFaltante?: string | null;
};

// Una sola lista con los partidos que organizás y en los que jugás
type ItemLista =
  | { clave: string; rol: "organizador"; partido: Tarjeta }
  | { clave: string; rol: "jugador"; partido: TarjetaInscrita };

type Filtro = "todos" | "organizador" | "jugador";
type ModoModalInscritos = "gestionar" | "calificar";

function esPartidoPasado(fechaHora?: string | null): boolean {
  return !!fechaHora && new Date(fechaHora).getTime() < Date.now();
}

export default function PartidosTab() {
  const [filtro, setFiltro] = useState<Filtro>("todos");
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
  const [comentarios, setComentarios] = useState<Record<number, string>>({}); // comentario opcional por jugador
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
      const res = await apiFetch(`/usuario/${usuario.id}/partidos`);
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

      const res = await apiFetch(`/usuario/${usuario.id}/tarjetas-inscritas`);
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

  // Trae los partidos creados y los inscritos al mismo tiempo
  const cargarDatos = useCallback(async (mostrarLoader = false) => {
    if (mostrarLoader) setLoading(true);
    await Promise.all([fetchPartidos(), fetchInscritos()]);
    if (mostrarLoader) setLoading(false);
  }, [fetchPartidos, fetchInscritos]);

  useEffect(() => {
    if (usuario) {
      cargarDatos(true);
    }
  }, [cargarDatos, usuario]);

  useFocusEffect(
    useCallback(() => {
      cargarDatos(false);
    }, [cargarDatos])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    cargarDatos(false);
  }, [cargarDatos]);

  const resetEstadoModal = () => {
    setCalificaciones({});
    setComentarios({});
    setResenasEnviadas(new Set());
  };

  const verInscritos = async (tarjetaInfo: Tarjeta) => {
    try {
      if (!tarjetaInfo.tarjetaId) {
        Alert.alert("Info", "No se encontró la tarjeta asociada a este partido");
        return;
      }

      const res = await apiFetch(`/tarjetas/${tarjetaInfo.tarjetaId}/inscritos`);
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
      const res = await apiFetch(`/tarjetas/${tarjetaInfo.id}/inscritos`);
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
      const res = await apiFetch(`/resenas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receptorId,
          partidoId: partidoSeleccionado.id,
          calificacion,
          comentario: (comentarios[receptorId] ?? "").trim(),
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
              const res = await apiFetch(`/partidos/${partidoId}`, {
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
      const res = await apiFetch(`/tarjetas/${tarjetaSeleccionada}/desinscribir`, {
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
      const res = await apiFetch(`/tarjetas/${tarjetaId}/desinscribir`, {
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

  const coincideBusqueda = (partido: { cancha?: string; lugar?: string }) => {
    if (!searchText.trim()) return true;
    const busqueda = searchText.toLowerCase();
    return (
      (partido.cancha ?? "").toLowerCase().includes(busqueda) ||
      (partido.lugar ?? "").toLowerCase().includes(busqueda)
    );
  };

  // Orden: primero los próximos (el más cercano arriba), después los ya jugados (el más reciente arriba)
  const ordenarPorFecha = (a: ItemLista, b: ItemLista) => {
    const fechaA = a.partido.fechaHora ? new Date(a.partido.fechaHora).getTime() : Infinity;
    const fechaB = b.partido.fechaHora ? new Date(b.partido.fechaHora).getTime() : Infinity;
    const pasadoA = esPartidoPasado(a.partido.fechaHora);
    const pasadoB = esPartidoPasado(b.partido.fechaHora);
    if (pasadoA !== pasadoB) return pasadoA ? 1 : -1;
    if (fechaA === fechaB) return 0; // también cubre dos partidos sin fecha
    return pasadoA ? fechaB - fechaA : fechaA - fechaB;
  };

  const listaPartidos: ItemLista[] = [
    ...tarjetas.map((partido): ItemLista => ({ clave: `org-${partido.id}`, rol: "organizador", partido })),
    ...tarjetasInscritas.map((partido): ItemLista => ({ clave: `jug-${partido.id}`, rol: "jugador", partido })),
  ]
    .filter((item) => filtro === "todos" || item.rol === filtro)
    .filter((item) => coincideBusqueda(item.partido))
    .sort(ordenarPorFecha);

  const textoListaVacia =
    filtro === "organizador"
      ? "No creaste ningún partido todavía"
      : filtro === "jugador"
        ? "No estás inscripto en ningún partido todavía"
        : "Todavía no tenés partidos. Creá uno o inscribite desde Buscar";

  const partidoModalEsPasado = esPartidoPasado(partidoSeleccionado?.fechaHora ?? null);

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: "center", alignItems: "center" }]} edges={["top", "left", "right"]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.cargandoTexto}>Cargando partidos...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <Text style={styles.headerTitulo}>Mis partidos</Text>
        <TextInput
          placeholder="Buscar partidos..."
          placeholderTextColor={colors.textMuted}
          style={styles.searchBar}
          value={searchText}
          onChangeText={setSearchText}
        />
      </View>

      <View style={styles.segmentado}>
        {([
          { valor: "todos", etiqueta: "Todos" },
          { valor: "organizador", etiqueta: "Organizo" },
          { valor: "jugador", etiqueta: "Juego" },
        ] as const).map(({ valor, etiqueta }) => (
          <Pressable
            key={valor}
            style={[styles.chip, filtro === valor && styles.chipActivo]}
            onPress={() => setFiltro(valor)}
          >
            <Text style={[styles.chipTexto, filtro === valor && styles.chipTextoActivo]}>
              {etiqueta}
            </Text>
          </Pressable>
        ))}
      </View>

      <FlatList
        data={listaPartidos}
        keyExtractor={(item) => item.clave}
        renderItem={({ item }) => {
          const finalizado = esPartidoPasado(item.partido.fechaHora);

          if (item.rol === "organizador") {
            const partido = item.partido;
            return (
              <View style={styles.item}>
                <Partidos
                  rol="organizador"
                  finalizado={finalizado}
                  item={{
                    id: partido.id,
                    cancha: partido.cancha,
                    lugar: partido.lugar,
                    dia: partido.dia,
                    hora: partido.hora,
                    jugadoresFaltantes: partido.jugadoresFaltantes,
                    usuarioId: partido.usuarioId,
                    posicionFaltante: partido.posicionFaltante,
                  }}
                />
                <View style={styles.botonesRow}>
                  <Pressable
                    style={styles.botonDarBaja}
                    onPress={() => eliminarPartido(partido.id)}
                  >
                    <Text style={styles.botonTexto}>Eliminar Partido</Text>
                  </Pressable>
                  <Pressable
                    style={styles.botonVerInscritos}
                    onPress={() => verInscritos(partido)}
                  >
                    <Text style={styles.botonTexto}>Ver Inscritos</Text>
                  </Pressable>
                </View>
              </View>
            );
          }

          const partido = item.partido;
          return (
            <View style={styles.item}>
              <Partidos
                rol="jugador"
                finalizado={finalizado}
                creadoPor={partido.usuario}
                item={{
                  id: partido.id,
                  cancha: partido.cancha,
                  lugar: partido.lugar,
                  dia: partido.dia,
                  hora: partido.hora,
                  jugadoresFaltantes: partido.jugadoresFaltantes,
                  usuarioId: partido.usuarioId,
                  posicionFaltante: partido.posicionFaltante,
                }}
              />
              <View style={styles.botonesRow}>
                {!finalizado && (
                  <Pressable
                    style={[
                      styles.botonDarBaja,
                      dandoseDeBajaId === partido.id && styles.usuarioBajaButtonDisabled,
                    ]}
                    disabled={dandoseDeBajaId === partido.id}
                    onPress={() => darseDeBaja(partido.id)}
                  >
                    <Text style={styles.botonTexto}>
                      {dandoseDeBajaId === partido.id ? "Procesando..." : "Darse de baja"}
                    </Text>
                  </Pressable>
                )}
                {finalizado && (
                  <Pressable
                    style={styles.botonVerInscritos}
                    onPress={() => abrirCalificarInscritos(partido)}
                  >
                    <Text style={styles.botonTexto}>Calificar</Text>
                  </Pressable>
                )}
              </View>
            </View>
          );
        }}
        contentContainerStyle={styles.lista}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={<Text style={styles.emptyText}>{textoListaVacia}</Text>}
      />

      <Modal visible={modalVisible} animationType="slide" transparent>
        {/* Sube el modal cuando aparece el teclado (para escribir el comentario) */}
        <KeyboardAvoidingView style={styles.modalFondo} behavior="padding">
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
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {usuariosInscritos.length > 0 ? (
              usuariosInscritos.map((persona) => {
                const yaCalificado = resenasEnviadas.has(persona.id);
                return (
                  <View key={persona.id} style={styles.usuarioBloque}>
                    <View style={styles.usuarioRow}>
                      <Text style={styles.usuarioTexto}>
                        {persona.nombre}
                        {!!persona.totalResenas && (
                          <Text style={styles.usuarioRating}>
                            {"  "}⭐ {(persona.promedio ?? 0).toFixed(1)} ({persona.totalResenas})
                          </Text>
                        )}
                      </Text>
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
                        <View>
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
                        <TextInput
                          style={styles.inputComentario}
                          placeholder="Comentario (opcional)"
                          placeholderTextColor={colors.textMuted}
                          value={comentarios[persona.id] ?? ""}
                          onChangeText={(texto) =>
                            setComentarios((prev) => ({ ...prev, [persona.id]: texto }))
                          }
                          maxLength={200}
                          multiline
                        />
                        </View>
                      )
                    )}
                  </View>
                );
              })
            ) : (
              <Text style={styles.sinDatosTexto}>
                No hay usuarios inscritos aún
              </Text>
            )}
            </ScrollView>
            <Pressable
              style={styles.botonCerrarModal}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.botonCerrarModalTexto}>Cerrar</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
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
    marginBottom: spacing.sm,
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
    color: colors.text,
  },
  segmentado: {
    flexDirection: "row",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  chip: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
  },
  chipActivo: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipTexto: {
    color: colors.text,
    fontWeight: "600",
    fontSize: 14,
  },
  chipTextoActivo: {
    color: colors.white,
  },
  lista: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    paddingTop: spacing.md,
  },
  item: {
    marginBottom: spacing.md,
  },
  emptyText: {
    textAlign: "center",
    color: colors.textMuted,
    marginTop: 60,
    fontSize: 15,
  },
  sinDatosTexto: {
    textAlign: "center",
    color: colors.textMuted,
    fontSize: 14,
  },
  botonesRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  botonDarBaja: {
    backgroundColor: colors.danger,
    padding: 11,
    borderRadius: radius.md,
    alignItems: "center",
    flex: 1,
  },
  botonVerInscritos: {
    backgroundColor: colors.primary,
    padding: 11,
    borderRadius: radius.md,
    alignItems: "center",
    flex: 1,
  },
  botonTexto: {
    color: colors.white,
    fontWeight: "700",
    fontSize: 14,
  },
  modalFondo: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },
  inputComentario: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    marginTop: spacing.sm,
    fontSize: 14,
    color: colors.text,
    minHeight: 40,
  },
  modalContenido: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: spacing.lg,
    width: "85%",
    maxHeight: "80%",
    ...shadow.card,
  },
  modalTitulo: {
    ...typography.h2,
    marginBottom: spacing.md,
    textAlign: "center",
  },
  avisoCalificar: {
    fontSize: 12,
    color: colors.textMuted,
    fontStyle: "italic",
    textAlign: "center",
    marginBottom: spacing.sm,
  },
  usuarioBloque: {
    marginVertical: 6,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  usuarioTexto: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
    marginVertical: 5,
  },
  usuarioRating: {
    fontSize: 13,
    fontWeight: "700",
    color: "#b7791f",
  },
  usuarioRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  usuarioBajaButton: {
    backgroundColor: colors.danger,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.sm,
  },
  usuarioBajaButtonDisabled: {
    opacity: 0.6,
  },
  usuarioBajaTexto: {
    color: colors.white,
    fontWeight: "700",
    fontSize: 12,
  },
  calificarFila: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  botonCalificar: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.sm,
  },
  botonCalificarTexto: {
    color: colors.white,
    fontWeight: "700",
    fontSize: 12,
  },
  yaCalificadoTexto: {
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  botonCerrarModal: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 11,
    borderRadius: radius.md,
    alignItems: "center",
    marginTop: spacing.md,
  },
  botonCerrarModalTexto: {
    color: colors.textMuted,
    fontWeight: "700",
    fontSize: 14,
  },
});