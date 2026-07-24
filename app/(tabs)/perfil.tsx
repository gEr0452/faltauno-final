import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { API_URL } from "../../config/config";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { actualizarImagenAsync, logoutAsync } from "@/store/slices/authSlice";

type Preferencias = {
  diasDisponibles: string;
  horariosDisponibles: string;
  barriosPreferidos: string;
};

export default function PerfilUsuario() {
  const [modalPref, setModalPref] = useState(false);
  const [preferencias, setPreferencias] = useState<Preferencias>({
    diasDisponibles: "",
    horariosDisponibles: "",
    barriosPreferidos: ""
  });
  const [loading, setLoading] = useState(true);
  const [subiendoImagen, setSubiendoImagen] = useState(false);
  const [promedioResenas, setPromedioResenas] = useState(0);
  const [totalResenas, setTotalResenas] = useState(0);

  const dispatch = useAppDispatch();
  const { usuario: usuarioRedux, isAuthenticated } = useAppSelector((state) => state.auth);

  useEffect(() => {
    if (!isAuthenticated || !usuarioRedux) {
      router.replace("/login");
      return;
    }
  }, [isAuthenticated, usuarioRedux, router]);

  useEffect(() => {
    if (usuarioRedux) {
      cargarDatosUsuario();
    }
  }, [usuarioRedux]);

  // Recargar datos cuando vuelves a esta pantalla
  useFocusEffect(
    useCallback(() => {
      if (usuarioRedux) {
        cargarDatosUsuario();
      }
    }, [usuarioRedux])
  );

  const cargarDatosUsuario = async () => {
    if (!usuarioRedux) return;

    try {
      const userResponse = await fetch(`${API_URL}/usuario/${usuarioRedux.id}`);
      const userData = await userResponse.json();
      setPreferencias({
        diasDisponibles: userData.diasDisponibles || "",
        horariosDisponibles: userData.horariosDisponibles || "",
        barriosPreferidos: userData.barriosPreferidos || ""
      });

      const resenasResponse = await fetch(`${API_URL}/usuario/${usuarioRedux.id}/resenas`);
      const resenasData = await resenasResponse.json();
      setPromedioResenas(resenasData.promedio ?? 0);
      setTotalResenas(resenasData.total ?? 0);
    } catch (error) {
      console.error("Error al cargar datos:", error);
      Alert.alert("Error", "No se pudo cargar la información del usuario");
    } finally {
      setLoading(false);
    }
  };

  const guardarPreferencias = async () => {
    if (!usuarioRedux) return;
    
    try {
      const response = await fetch(`${API_URL}/usuario/${usuarioRedux.id}/preferencias`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(preferencias),
      });

      if (response.ok) {
        await cargarDatosUsuario();
        setModalPref(false);
        Alert.alert("Éxito", "Preferencias guardadas correctamente");
      } else {
        throw new Error("Error al guardar preferencias");
      }
    } catch (error) {
      console.error("Error al guardar preferencias:", error);
      Alert.alert("Error", "No se pudieron guardar las preferencias");
    }
  };

  const cambiarFoto = async () => {
    if (!usuarioRedux) return;

    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      Alert.alert("Permiso requerido", "Necesitamos acceso a tus fotos para cambiar la imagen de perfil");
      return;
    }

    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });

    if (resultado.canceled || !resultado.assets[0]) return;

    try {
      setSubiendoImagen(true);

      // Redimensionar para que la foto en base64 no sea pesada al guardarla
      const manipulado = await ImageManipulator.manipulateAsync(
        resultado.assets[0].uri,
        [{ resize: { width: 400 } }],
        { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );

      if (!manipulado.base64) {
        throw new Error("No se pudo procesar la imagen");
      }

      const imagen = `data:image/jpeg;base64,${manipulado.base64}`;
      await dispatch(actualizarImagenAsync({ usuarioId: usuarioRedux.id, imagen })).unwrap();
    } catch (error) {
      console.error("Error al actualizar la foto:", error);
      Alert.alert("Error", "No se pudo actualizar la foto de perfil");
    } finally {
      setSubiendoImagen(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      "Cerrar sesión",
      "¿Estás seguro de que deseas cerrar sesión?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Cerrar sesión",
          style: "destructive",
          onPress: async () => {
            await dispatch(logoutAsync());
            router.replace("/login");
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <Text>Cargando...</Text>
      </View>
    );
  }

  if (!usuarioRedux || !isAuthenticated) {
    return (
      <View style={styles.container}>
        <Text>Error al cargar el usuario</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitulo}>FaltaUno</Text>
      </View>

      <View style={styles.contenido}>
        <Text style={styles.titulo}>Perfil del Usuario</Text>

        <Pressable style={styles.avatarContenedor} onPress={cambiarFoto} disabled={subiendoImagen}>
          {usuarioRedux.imagen ? (
            <Image source={{ uri: usuarioRedux.imagen }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]}>
              <Text style={styles.avatarPlaceholderTexto}>
                {usuarioRedux.nombre?.charAt(0).toUpperCase() ?? "?"}
              </Text>
            </View>
          )}
          {subiendoImagen ? (
            <ActivityIndicator style={styles.avatarLoader} color="#fff" />
          ) : (
            <Text style={styles.avatarTexto}>Cambiar foto</Text>
          )}
        </Pressable>

        <Text style={styles.dato}>Nombre: {usuarioRedux.nombre}</Text>
        <Text style={styles.dato}>Email: {usuarioRedux.correo}</Text>
        <Text style={styles.dato}>
          {totalResenas > 0
            ? `⭐ ${promedioResenas.toFixed(1)} (${totalResenas} reseña${totalResenas === 1 ? "" : "s"})`
            : "Todavía no tenés reseñas"}
        </Text>

        <Pressable style={styles.boton} onPress={() => router.push("/(tabs)/partidos")}>
          <Text style={styles.botonTexto}>Ver mis partidos →</Text>
        </Pressable>

        <Pressable style={styles.boton} onPress={() => setModalPref(true)}>
          <Text style={styles.botonTexto}>Editar Preferencias</Text>
        </Pressable>

        <Pressable style={styles.botonCerrar} onPress={handleLogout}>
          <Text style={styles.botonTexto}>Cerrar Sesión</Text>
        </Pressable>
      </View>

      <Modal visible={modalPref} animationType="slide" transparent>
        <View style={styles.modalFondo}>
          <View style={styles.modalContenido}>
            <Text style={styles.tituloModal}>Preferencias</Text>

            <TextInput
              style={styles.input}
              placeholder="Días disponibles"
              placeholderTextColor="#999"
              value={preferencias.diasDisponibles}
              onChangeText={(text) => setPreferencias(prev => ({...prev, diasDisponibles: text}))}
            />
            <TextInput
              style={styles.input}
              placeholder="Horarios disponibles"
              placeholderTextColor="#999"
              value={preferencias.horariosDisponibles}
              onChangeText={(text) => setPreferencias(prev => ({...prev, horariosDisponibles: text}))}
            />
            <TextInput
              style={styles.input}
              placeholder="Barrios preferidos"
              placeholderTextColor="#999"
              value={preferencias.barriosPreferidos}
              onChangeText={(text) => setPreferencias(prev => ({...prev, barriosPreferidos: text}))}
            />

            <View style={styles.botonesModal}>
              <Pressable style={[styles.boton, styles.botonCancelar]} onPress={() => setModalPref(false)}>
                <Text style={styles.botonTexto}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.boton} onPress={guardarPreferencias}>
                <Text style={styles.botonTexto}>Guardar</Text>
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
    justifyContent: "center",
    elevation: 4,
  },
  headerTitulo: { fontSize: 24, fontWeight: "bold", color: "#fff" },
  contenido: { flex: 1, padding: 20 },
  titulo: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#2e7d32",
    marginBottom: 15,
  },
  dato: { fontSize: 16, marginVertical: 4 },
  avatarContenedor: {
    alignItems: "center",
    marginBottom: 10,
  },
  avatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
  },
  avatarPlaceholder: {
    backgroundColor: "#2e7d32",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarPlaceholderTexto: {
    color: "#fff",
    fontSize: 32,
    fontWeight: "bold",
  },
  avatarLoader: {
    marginTop: 6,
  },
  avatarTexto: {
    marginTop: 6,
    color: "#2e7d32",
    fontWeight: "600",
    fontSize: 13,
  },
  boton: {
    backgroundColor: "#2e7d32",
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
    marginVertical: 8,
  },
  botonTexto: { color: "#fff", fontWeight: "bold", fontSize: 16 },
  botonCerrar: {
    backgroundColor: "#c62828",
    marginTop: 20,
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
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
    width: "90%",
    maxHeight: "85%",
  },
  tituloModal: { 
    fontSize: 18, 
    fontWeight: "bold", 
    color: "#2e7d32",
    marginBottom: 15,
    textAlign: "center"
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  botonesModal: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
  },
  botonCancelar: {
    backgroundColor: "#666",
  },
});