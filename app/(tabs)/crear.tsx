import React, { useState, useEffect, useRef } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import DateTimePicker from "@react-native-community/datetimepicker";
import { API_URL } from "../../config/config";
import { useAppSelector } from "@/store/hooks";
import MapaSelector, { MapaSelectorHandle } from "../../components/mapa-selector";
import { colors, radius, spacing, shadow, typography } from "@/constants/faltauno-theme";

const POSICIONES = ["arquero", "defensor", "mediocampista", "delantero"] as const;

type SugerenciaLugar = {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
};

export default function Formulario() {
  const [modalVisible, setModalVisible] = useState(false);
  const [cancha, setCancha] = useState("");
  const [lugar, setLugar] = useState("");
  const [fecha, setFecha] = useState(new Date());
  const [hora, setHora] = useState(new Date());
  const [jugadoresFaltantes, setJugadoresFaltantes] = useState("");
  const [posicionesFaltantes, setPosicionesFaltantes] = useState<string[]>([]);
  const [latitud, setLatitud] = useState<number | null>(null);
  const [longitud, setLongitud] = useState<number | null>(null);
  const [sugerencias, setSugerencias] = useState<SugerenciaLugar[]>([]);
  const [loading, setLoading] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const router = useRouter();
  const mapaRef = useRef<MapaSelectorHandle>(null);
  const ultimaSeleccionRef = useRef<string | null>(null);
  const { usuario, isAuthenticated } = useAppSelector((state) => state.auth);

  // Busca sugerencias de lugares (OpenStreetMap) a partir de lo que se escribe en "Lugar"
  useEffect(() => {
    const texto = lugar.trim();
    if (texto.length < 3 || texto === ultimaSeleccionRef.current) {
      setSugerencias([]);
      return;
    }

    const timeout = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(texto)}`
        );
        const data = await res.json();
        setSugerencias(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Error al buscar sugerencias de lugar:", err);
      }
    }, 500);

    return () => clearTimeout(timeout);
  }, [lugar]);

  const seleccionarSugerencia = (sugerencia: SugerenciaLugar) => {
    ultimaSeleccionRef.current = sugerencia.display_name;
    setLugar(sugerencia.display_name);
    setSugerencias([]);

    const lat = parseFloat(sugerencia.lat);
    const lng = parseFloat(sugerencia.lon);
    setLatitud(lat);
    setLongitud(lng);
    mapaRef.current?.moverMarcador(lat, lng);
  };

  useEffect(() => {
    if (!isAuthenticated || !usuario) {
      router.replace("/login");
    }
  }, [isAuthenticated, usuario, router]);

  const formatearFecha = (date: Date): string => {
    const dias = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    const meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio",
                   "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
    return `${dias[date.getDay()]} ${date.getDate()} de ${meses[date.getMonth()]}`;
  };

  const formatearHora = (date: Date): string => {
    const horas = date.getHours().toString().padStart(2, "0");
    const minutos = date.getMinutes().toString().padStart(2, "0");
    return `${horas}:${minutos}`;
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === "android") {
      setShowDatePicker(false);
    }
    if (event.type !== "dismissed" && selectedDate) {
      setFecha(selectedDate);
    }
    if (Platform.OS === "ios") {
      setShowDatePicker(false);
    }
  };

  const onTimeChange = (event: any, selectedTime?: Date) => {
    if (Platform.OS === "android") {
      setShowTimePicker(false);
    }
    if (event.type !== "dismissed" && selectedTime) {
      setHora(selectedTime);
    }
    if (Platform.OS === "ios") {
      setShowTimePicker(false);
    }
  };

  const crearPartido = async () => {
    if (!cancha || !lugar || !jugadoresFaltantes) {
      Alert.alert("Error", "Por favor completa todos los campos");
      return;
    }

    if (!jugadoresFaltantes || parseInt(jugadoresFaltantes) <= 0) {
      Alert.alert("Error", "Debes ingresar al menos 1 jugador faltante");
      return;
    }

    // Fecha elegida + hora elegida en un solo Date
    const fechaHoraCombinada = new Date(fecha);
    fechaHoraCombinada.setHours(hora.getHours(), hora.getMinutes(), 0, 0);

    if (fechaHoraCombinada.getTime() <= Date.now()) {
      Alert.alert("Error", "La fecha y hora del partido ya pasaron. Elegí un horario futuro.");
      return;
    }

    setLoading(true);

    try {
      const diaFormateado = formatearFecha(fecha);
      const horaFormateada = formatearHora(hora);

      const response = await fetch(`${API_URL}/partidos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cancha,
          lugar,
          dia: diaFormateado,
          hora: horaFormateada,
          jugadoresFaltantes: parseInt(jugadoresFaltantes),
          usuarioId: usuario?.id,
          posicionFaltante: posicionesFaltantes.length > 0 ? posicionesFaltantes.join(",") : null,
          latitud,
          longitud,
          fechaHora: fechaHoraCombinada.toISOString(),
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "No se pudo crear el partido");
      }

      Alert.alert("Éxito", "¡Partido creado correctamente!");

      // Limpia formulario y cierra modal
      setCancha("");
      setLugar("");
      setFecha(new Date());
      setHora(new Date());
      setJugadoresFaltantes("");
      setPosicionesFaltantes([]);
      setLatitud(null);
      setLongitud(null);
      setModalVisible(false);
    } catch (err) {
      console.error(err);
      Alert.alert("Error", err instanceof Error ? err.message : "No se pudo crear el partido");
    } finally {
      setLoading(false);
    }
  };

  const handleJugadoresChange = (text: string) => {
    // Solo permite números
    const numericValue = text.replace(/[^0-9]/g, "");
    setJugadoresFaltantes(numericValue);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <View style={styles.content}>
        <View style={styles.logoContenedor}>
          <Text style={styles.logoEmoji}>⚽</Text>
        </View>
        <Text style={styles.titulo}>¿Te falta uno?</Text>
        <Text style={styles.subtitulo}>Organizá un partido y encontrá jugadores en minutos</Text>

        <Pressable
          style={({ pressed }) => [styles.boton, pressed && styles.pressed]}
          onPress={() => setModalVisible(true)}
        >
          <Text style={styles.botonTexto}>Crear tu partido</Text>
        </Pressable>
      </View>

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        {/* Sube el formulario cuando aparece el teclado */}
        <KeyboardAvoidingView style={styles.modalFondo} behavior="padding">
          <View style={styles.modalContenido}>
          <Text style={styles.modalTitulo}>Nuevo partido</Text>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Text style={styles.label}>Cancha</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej: Parque Central"
              placeholderTextColor={colors.textMuted}
              value={cancha}
              onChangeText={setCancha}
            />

            <Text style={styles.label}>Lugar</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej: Belgrano"
              placeholderTextColor={colors.textMuted}
              value={lugar}
              onChangeText={setLugar}
            />
            {sugerencias.length > 0 && (
              <View style={styles.sugerenciasContenedor}>
                {sugerencias.map((sugerencia) => (
                  <Pressable
                    key={sugerencia.place_id}
                    style={styles.sugerenciaItem}
                    onPress={() => seleccionarSugerencia(sugerencia)}
                  >
                    <Text style={styles.sugerenciaTexto} numberOfLines={2}>
                      {sugerencia.display_name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            <Text style={styles.label}>Día</Text>
            <Pressable
              style={styles.input}
              onPress={() => setShowDatePicker(true)}
            >
              <Text style={styles.pickerText}>
                {formatearFecha(fecha)}
              </Text>
            </Pressable>
            {showDatePicker && (
              <>
                {Platform.OS === "ios" && (
                  <View style={styles.iosPickerContainer}>
                    <View style={styles.iosPickerHeader}>
                      <Pressable onPress={() => setShowDatePicker(false)}>
                        <Text style={styles.iosPickerButton}>Cancelar</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          setShowDatePicker(false);
                        }}
                      >
                        <Text style={[styles.iosPickerButton, styles.iosPickerButtonConfirm]}>
                          Confirmar
                        </Text>
                      </Pressable>
                    </View>
                    <DateTimePicker
                      value={fecha}
                      mode="date"
                      display="spinner"
                      onChange={onDateChange}
                      minimumDate={new Date()}
                      locale="es-ES"
                      style={styles.iosPicker}
                    />
                  </View>
                )}
                {Platform.OS === "android" && (
                  <DateTimePicker
                    value={fecha}
                    mode="date"
                    display="default"
                    onChange={onDateChange}
                    minimumDate={new Date()}
                    locale="es-ES"
                  />
                )}
              </>
            )}

            <Text style={styles.label}>Hora</Text>
            <Pressable
              style={styles.input}
              onPress={() => setShowTimePicker(true)}
            >
              <Text style={styles.pickerText}>
                {formatearHora(hora)}
              </Text>
            </Pressable>
            {showTimePicker && (
              <>
                {Platform.OS === "ios" && (
                  <View style={styles.iosPickerContainer}>
                    <View style={styles.iosPickerHeader}>
                      <Pressable onPress={() => setShowTimePicker(false)}>
                        <Text style={styles.iosPickerButton}>Cancelar</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          setShowTimePicker(false);
                        }}
                      >
                        <Text style={[styles.iosPickerButton, styles.iosPickerButtonConfirm]}>
                          Confirmar
                        </Text>
                      </Pressable>
                    </View>
                    <DateTimePicker
                      value={hora}
                      mode="time"
                      display="spinner"
                      onChange={onTimeChange}
                      is24Hour={true}
                      locale="es-ES"
                      style={styles.iosPicker}
                    />
                  </View>
                )}
                {Platform.OS === "android" && (
                  <DateTimePicker
                    value={hora}
                    mode="time"
                    display="default"
                    onChange={onTimeChange}
                    is24Hour={true}
                    locale="es-ES"
                  />
                )}
              </>
            )}

            <Text style={styles.label}>Jugadores faltantes</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej: 2"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              value={jugadoresFaltantes}
              onChangeText={handleJugadoresChange}
              maxLength={2}
            />

            <Text style={styles.label}>Posiciones que faltan (opcional, podés elegir varias)</Text>
            <View style={styles.chipsFila}>
              {POSICIONES.map((posicion) => {
                const seleccionada = posicionesFaltantes.includes(posicion);
                return (
                  <Pressable
                    key={posicion}
                    style={[styles.chip, seleccionada && styles.chipActivo]}
                    onPress={() =>
                      setPosicionesFaltantes((actual) =>
                        actual.includes(posicion)
                          ? actual.filter((p) => p !== posicion)
                          : [...actual, posicion]
                      )
                    }
                  >
                    <Text style={[styles.chipTexto, seleccionada && styles.chipTextoActivo]}>
                      {posicion}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Ubicación en el mapa (opcional)</Text>
            <MapaSelector
              ref={mapaRef}
              latitud={latitud}
              longitud={longitud}
              onLocationSelected={(lat, lng) => {
                setLatitud(lat);
                setLongitud(lng);
              }}
            />
          </ScrollView>

            <View style={styles.botonesFila}>
              <Pressable
                style={({ pressed }) => [
                  styles.botonConfirmar,
                  loading && styles.botonDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={crearPartido}
                disabled={loading}
              >
                <Text style={styles.botonTexto}>
                  {loading ? "Creando..." : "Confirmar"}
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.botonDescartar, pressed && styles.pressed]}
                onPress={() => setModalVisible(false)}
                disabled={loading}
              >
                <Text style={styles.botonDescartarTexto}>Descartar</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: spacing.xl,
  },
  logoContenedor: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
  },
  logoEmoji: {
    fontSize: 36,
  },
  titulo: {
    ...typography.h1,
    fontSize: 24,
    textAlign: "center",
    marginBottom: 6,
  },
  subtitulo: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: "center",
    marginBottom: spacing.xl,
  },
  boton: {
    backgroundColor: colors.primary,
    paddingVertical: 15,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    alignItems: "center",
    minWidth: 200,
    ...shadow.soft,
  },
  pressed: {
    opacity: 0.85,
  },
  botonDisabled: {
    backgroundColor: "#B7BCC4",
  },
  botonTexto: { color: colors.white, fontWeight: "700", fontSize: 16 },
  modalFondo: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContenido: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: spacing.lg,
    width: "88%",
    maxHeight: "85%",
    ...shadow.card,
  },
  modalTitulo: {
    ...typography.h2,
    textAlign: "center",
    marginBottom: spacing.sm,
  },
  label: {
    fontWeight: "700",
    fontSize: 13,
    color: colors.primaryDark,
    marginTop: spacing.sm,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: 12,
    fontSize: 14,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  chipsFila: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.sm,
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
    fontSize: 13,
    fontWeight: "600",
  },
  chipTextoActivo: {
    color: colors.white,
  },
  sugerenciasContenedor: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    marginTop: -2,
    marginBottom: spacing.sm,
    overflow: "hidden",
  },
  sugerenciaItem: {
    padding: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sugerenciaTexto: {
    fontSize: 13,
    color: colors.text,
  },
  botonesFila: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  botonConfirmar: {
    flex: 1,
    backgroundColor: colors.primary,
    paddingVertical: 13,
    borderRadius: radius.md,
    alignItems: "center",
  },
  botonDescartar: {
    flex: 1,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 13,
    borderRadius: radius.md,
    alignItems: "center",
  },
  botonDescartarTexto: {
    color: colors.textMuted,
    fontWeight: "700",
    fontSize: 15,
  },
  pickerText: {
    fontSize: 14,
    color: colors.text,
    paddingVertical: 2,
  },
  iosPickerContainer: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
  },
  iosPickerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.background,
  },
  iosPickerButton: {
    fontSize: 16,
    color: colors.primary,
    fontWeight: "600",
  },
  iosPickerButtonConfirm: {
    color: colors.primary,
  },
  iosPicker: {
    height: 200,
  },
});