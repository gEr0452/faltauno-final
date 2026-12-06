import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Image, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import { API_URL, urlImagen } from "../../config/config";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { actualizarImagenAsync, actualizarPreferenciasAsync, logoutAsync } from "@/store/slices/authSlice";
import { colors, radius, spacing, shadow, typography } from "@/constants/faltauno-theme";
import Estrellas from "../../components/estrellas";

type Resena = {
  id: number;
  calificacion: number;
  comentario?: string | null;
  createdAt: string;
  autor: { id: number; nombre: string; imagen?: string | null };
};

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
  const [resenas, setResenas] = useState<Resena[]>([]);
  const [modalResenas, setModalResenas] = useState(false);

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
      setResenas(resenasData.resenas ?? []);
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
      await dispatch(actualizarPreferenciasAsync({ usuarioId: usuarioRedux.id, ...preferencias })).unwrap();
      setModalPref(false);
      Alert.alert("Éxito", "Preferencias guardadas correctamente");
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

      // Redimensionar para que el archivo que se sube no sea pesado
      const manipulado = await ImageManipulator.manipulateAsync(
        resultado.assets[0].uri,
        [{ resize: { width: 400 } }],
        { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG }
      );

      await dispatch(actualizarImagenAsync({ usuarioId: usuarioRedux.id, uri: manipulado.uri })).unwrap();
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
      <SafeAreaView style={[styles.container, styles.centrado]} edges={["top", "left", "right"]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  if (!usuarioRedux || !isAuthenticated) {
    return (
      <SafeAreaView style={[styles.container, styles.centrado]} edges={["top", "left", "right"]}>
        <Text style={styles.errorTexto}>Error al cargar el usuario</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "left", "right"]}>
      <Text style={styles.headerTitulo}>Perfil</Text>

      <View style={styles.tarjetaPerfil}>
        <Pressable style={styles.avatarContenedor} onPress={cambiarFoto} disabled={subiendoImagen}>
          {usuarioRedux.imagen ? (
            <Image source={{ uri: urlImagen(usuarioRedux.imagen) }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarPlaceholder]}>
              <Text style={styles.avatarPlaceholderTexto}>
                {usuarioRedux.nombre?.charAt(0).toUpperCase() ?? "?"}
              </Text>
            </View>
          )}
          <View style={styles.editarFotoBadge}>
            {subiendoImagen ? (
              <ActivityIndicator size="small" color={colors.white} />
            ) : (
              <Ionicons name="camera" size={14} color={colors.white} />
            )}
          </View>
        </Pressable>

        <Text style={styles.nombre}>{usuarioRedux.nombre}</Text>
        <Text style={styles.email}>{usuarioRedux.correo}</Text>

        <View style={styles.ratingBadge}>
          <Text style={styles.ratingTexto}>
            {totalResenas > 0
              ? `⭐ ${promedioResenas.toFixed(1)} · ${totalResenas} reseña${totalResenas === 1 ? "" : "s"}`
              : "Todavía no tenés reseñas"}
          </Text>
        </View>
      </View>

      <View style={styles.menu}>
        <Pressable style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]} onPress={() => router.push("/(tabs)/partidos")}>
          <View style={styles.menuIcono}>
            <Ionicons name="football-outline" size={20} color={colors.primary} />
          </View>
          <Text style={styles.menuTexto}>Ver mis partidos</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>

        <Pressable style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]} onPress={() => setModalResenas(true)}>
          <View style={styles.menuIcono}>
            <Ionicons name="star-outline" size={20} color={colors.primary} />
          </View>
          <Text style={styles.menuTexto}>Ver mis reseñas ({totalResenas})</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>

        <Pressable style={({ pressed }) => [styles.menuItem, pressed && styles.pressed]} onPress={() => setModalPref(true)}>
          <View style={styles.menuIcono}>
            <Ionicons name="options-outline" size={20} color={colors.primary} />
          </View>
          <Text style={styles.menuTexto}>Editar preferencias</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </Pressable>
      </View>

      <Pressable style={({ pressed }) => [styles.botonCerrar, pressed && styles.pressed]} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={18} color={colors.danger} />
        <Text style={styles.botonCerrarTexto}>Cerrar sesión</Text>
      </Pressable>

      <Modal visible={modalResenas} animationType="slide" transparent onRequestClose={() => setModalResenas(false)}>
        <View style={styles.modalFondo}>
          <View style={styles.modalContenido}>
            <Text style={styles.tituloModal}>Reseñas recibidas</Text>

            <FlatList
              data={resenas}
              keyExtractor={(resena) => resena.id.toString()}
              renderItem={({ item: resena }) => (
                <View style={styles.resenaItem}>
                  {resena.autor.imagen ? (
                    <Image source={{ uri: urlImagen(resena.autor.imagen) }} style={styles.resenaAvatar} />
                  ) : (
                    <View style={[styles.resenaAvatar, styles.avatarPlaceholder]}>
                      <Text style={styles.resenaAvatarTexto}>{resena.autor.nombre.charAt(0).toUpperCase()}</Text>
                    </View>
                  )}
                  <View style={styles.resenaInfo}>
                    <View style={styles.resenaCabecera}>
                      <Text style={styles.resenaAutor} numberOfLines={1}>{resena.autor.nombre}</Text>
                      <Text style={styles.resenaFecha}>
                        {new Date(resena.createdAt).toLocaleDateString("es-AR")}
                      </Text>
                    </View>
                    <Estrellas value={resena.calificacion} size={14} />
                    {!!resena.comentario && <Text style={styles.resenaComentario}>{resena.comentario}</Text>}
                  </View>
                </View>
              )}
              ListEmptyComponent={
                <Text style={styles.resenasVacio}>
                  Todavía no te calificaron. Las reseñas aparecen después de jugar un partido.
                </Text>
              }
            />

            <Pressable
              style={({ pressed }) => [styles.botonSecundario, styles.botonCerrarResenas, pressed && styles.pressed]}
              onPress={() => setModalResenas(false)}
            >
              <Text style={styles.botonSecundarioTexto}>Cerrar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={modalPref} animationType="slide" transparent>
        {/* Sube el formulario cuando aparece el teclado */}
        <KeyboardAvoidingView style={styles.modalFondo} behavior="padding">
          <View style={styles.modalContenido}>
            <Text style={styles.tituloModal}>Preferencias</Text>

            <TextInput
              style={styles.input}
              placeholder="Días disponibles"
              placeholderTextColor={colors.textMuted}
              value={preferencias.diasDisponibles}
              onChangeText={(text) => setPreferencias(prev => ({...prev, diasDisponibles: text}))}
            />
            <TextInput
              style={styles.input}
              placeholder="Horarios disponibles"
              placeholderTextColor={colors.textMuted}
              value={preferencias.horariosDisponibles}
              onChangeText={(text) => setPreferencias(prev => ({...prev, horariosDisponibles: text}))}
            />
            <TextInput
              style={styles.input}
              placeholder="Barrios preferidos"
              placeholderTextColor={colors.textMuted}
              value={preferencias.barriosPreferidos}
              onChangeText={(text) => setPreferencias(prev => ({...prev, barriosPreferidos: text}))}
            />

            <View style={styles.botonesModal}>
              <Pressable style={({ pressed }) => [styles.botonSecundario, pressed && styles.pressed]} onPress={() => setModalPref(false)}>
                <Text style={styles.botonSecundarioTexto}>Cancelar</Text>
              </Pressable>
              <Pressable style={({ pressed }) => [styles.botonPrimario, pressed && styles.pressed]} onPress={guardarPreferencias}>
                <Text style={styles.botonPrimarioTexto}>Guardar</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background, padding: spacing.lg },
  centrado: { alignItems: "center", justifyContent: "center" },
  errorTexto: { color: colors.textMuted, fontSize: 15 },
  headerTitulo: {
    ...typography.h1,
    fontSize: 24,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  tarjetaPerfil: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: "center",
    marginBottom: spacing.lg,
    ...shadow.card,
  },
  avatarContenedor: {
    marginBottom: spacing.md,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: radius.pill,
  },
  avatarPlaceholder: {
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarPlaceholderTexto: {
    color: colors.white,
    fontSize: 34,
    fontWeight: "bold",
  },
  editarFotoBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.card,
  },
  nombre: {
    ...typography.h2,
    fontSize: 19,
  },
  email: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
    marginBottom: spacing.sm,
  },
  ratingBadge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  ratingTexto: {
    color: colors.primaryDark,
    fontWeight: "700",
    fontSize: 13,
  },
  menu: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    overflow: "hidden",
    marginBottom: spacing.lg,
    ...shadow.soft,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  menuIcono: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: spacing.md,
  },
  menuTexto: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: colors.text,
  },
  pressed: {
    opacity: 0.7,
  },
  botonCerrar: {
    flexDirection: "row",
    gap: spacing.xs,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing.md,
  },
  botonCerrarTexto: {
    color: colors.danger,
    fontWeight: "700",
    fontSize: 15,
  },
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
    width: "90%",
    maxHeight: "85%",
    ...shadow.card,
  },
  tituloModal: {
    ...typography.h2,
    marginBottom: spacing.md,
    textAlign: "center"
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    padding: 12,
    fontSize: 14,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  botonesModal: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  botonPrimario: {
    flex: 1,
    backgroundColor: colors.primary,
    paddingVertical: 13,
    borderRadius: radius.md,
    alignItems: "center",
  },
  botonPrimarioTexto: {
    color: colors.white,
    fontWeight: "700",
    fontSize: 15,
  },
  botonSecundario: {
    flex: 1,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 13,
    borderRadius: radius.md,
    alignItems: "center",
  },
  resenaItem: {
    flexDirection: "row",
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  resenaAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: spacing.sm,
  },
  resenaAvatarTexto: {
    color: colors.white,
    fontWeight: "700",
    fontSize: 15,
  },
  resenaInfo: {
    flex: 1,
  },
  resenaCabecera: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  resenaAutor: {
    fontWeight: "700",
    fontSize: 14,
    color: colors.text,
    flex: 1,
  },
  resenaFecha: {
    fontSize: 12,
    color: colors.textMuted,
    marginLeft: spacing.sm,
  },
  resenaComentario: {
    fontSize: 13,
    color: colors.text,
    marginTop: 2,
  },
  resenasVacio: {
    textAlign: "center",
    color: colors.textMuted,
    fontSize: 14,
    paddingVertical: spacing.lg,
  },
  botonCerrarResenas: {
    flex: 0,
    marginTop: spacing.md,
  },
  botonSecundarioTexto: {
    color: colors.textMuted,
    fontWeight: "700",
    fontSize: 15,
  },
});