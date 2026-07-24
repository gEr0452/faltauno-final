import React, { useState, useEffect, useRef } from "react";
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import DateTimePicker from "@react-native-community/datetimepicker";
import { API_URL } from "../../config/config";
import { useAppSelector } from "@/store/hooks";
import MapaSelector, { MapaSelectorHandle } from "../../components/mapa-selector";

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

    setLoading(true);

    try {
      const diaFormateado = formatearFecha(fecha);
      const horaFormateada = formatearHora(hora);

      const fechaHoraCombinada = new Date(fecha);
      fechaHoraCombinada.setHours(hora.getHours(), hora.getMinutes(), 0, 0);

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

      if (!response.ok) throw new Error("Error al crear el partido");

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
      Alert.alert("Error", "No se pudo crear el partido");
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
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitulo}>FaltaUno</Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.titulo}>¿Te falta uno?</Text>

        <Pressable style={styles.boton} onPress={() => setModalVisible(true)}>
          <Text style={styles.botonTexto}>Crear tu Partido</Text>
        </Pressable>
      </View>

      <Modal
        visible={modalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalFondo}>
          <View style={styles.modalContenido}>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Text style={styles.label}>Cancha</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej: Parque Central"
              value={cancha}
              onChangeText={setCancha}
            />

            <Text style={styles.label}>Lugar</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej: Belgrano"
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
                style={[
                  styles.boton, 
                  styles.botonConfirmar,
                  loading && styles.botonDisabled
                ]}
                onPress={crearPartido} // Llamada directa a la función
                disabled={loading}
              >
                <Text style={styles.botonTexto}>
                  {loading ? "Creando..." : "Confirmar"}
                </Text>
              </Pressable>

              <Pressable
                style={[styles.boton, styles.botonDescartar]}
                onPress={() => setModalVisible(false)}
                disabled={loading}
              >
                <Text style={styles.botonTexto}>Descartar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  header: {
    backgroundColor: "#2e7d32",
    paddingVertical: 20,
    alignItems: "center",
  },
  headerTitulo: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "bold",
    letterSpacing: 1,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  titulo: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#2e7d32",
    marginBottom: 20,
  },
  boton: {
    backgroundColor: "#2e7d32",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    alignItems: "center",
    marginVertical: 8,
    minWidth: 120,
  },
  botonDisabled: {
    backgroundColor: "#cccccc",
  },
  botonTexto: { color: "#fff", fontWeight: "bold", fontSize: 16 },
  modalFondo: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContenido: {
    backgroundColor: "#fff",
    borderRadius: 15,
    padding: 20,
    width: "85%",
    maxHeight: "85%",
    elevation: 5,
  },
  label: {
    fontWeight: "bold",
    fontSize: 14,
    color: "#2e7d32",
    marginTop: 10,
    marginBottom: 5,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 10,
    fontSize: 14,
    marginBottom: 10,
  },
  chipsFila: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  chip: {
    paddingVertical: 6,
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
    fontSize: 13,
    fontWeight: "600",
  },
  chipTextoActivo: {
    color: "#fff",
  },
  sugerenciasContenedor: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    marginTop: -6,
    marginBottom: 10,
    overflow: "hidden",
  },
  sugerenciaItem: {
    padding: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#eee",
  },
  sugerenciaTexto: {
    fontSize: 13,
    color: "#333",
  },
  botonesFila: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 15,
  },
  botonConfirmar: {
    flex: 1,
    marginRight: 8,
  },
  botonDescartar: {
    flex: 1,
    backgroundColor: "#555",
    marginLeft: 8,
  },
  pickerText: {
    fontSize: 14,
    color: "#000",
    paddingVertical: 2,
  },
  iosPickerContainer: {
    backgroundColor: "#fff",
    borderRadius: 10,
    marginTop: 5,
    marginBottom: 10,
    overflow: "hidden",
  },
  iosPickerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
    backgroundColor: "#f5f5f5",
  },
  iosPickerButton: {
    fontSize: 16,
    color: "#2e7d32",
    fontWeight: "600",
  },
  iosPickerButtonConfirm: {
    color: "#2e7d32",
  },
  iosPicker: {
    height: 200,
  },
});