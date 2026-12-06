import React, { useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import MapaMarcador from "./mapa-marcador";
import { urlImagen } from "../config/config";
import { colors, radius, spacing, shadow, typography } from "@/constants/faltauno-theme";

export type TarjetaType = {
  id: number;
  nombre: string;
  direccion: string;
  jugadores: number;
  fecha: string;
  image?: string;
  usuario: string;
  usuarioId: number;
  usuarioImagen?: string | null;
  usuarioPromedio?: number;
  usuarioTotalResenas?: number;
  latitud?: number | null;
  longitud?: number | null;
  posicionFaltante?: string | null;
  inscritos?: { id: number; nombre: string }[];
};

type Props = {
  item: TarjetaType;
  onInscribirse?: (tarjetaId: number) => Promise<void> | void;
  onDarseDeBaja?: (tarjetaId: number) => Promise<void> | void;
  currentUserId?: number;
  coincideConPreferencias?: boolean;
};

export default function Tarjeta({ item, onInscribirse, onDarseDeBaja, currentUserId, coincideConPreferencias }: Props) {
  const [modalVisible, setModalVisible] = useState(false);
  const estaInscrito = currentUserId != null && item.inscritos?.some((usuario) => usuario.id === currentUserId);
  const esCreador = currentUserId != null && item.usuarioId === currentUserId;
  const hayCupo = item.jugadores > 0;

  return (
    <View>
      <Pressable
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        onPress={() => setModalVisible(true)}
      >
        <Image
          source={item.image
            ? { uri: item.image }
            : require("../assets/images/arco.jpg")
          }
          style={styles.thumbnail}
        />
        <View style={styles.infoContainer}>
          {coincideConPreferencias && (
            <Text style={styles.preferidoTexto}>✓ Coincide con tus preferencias</Text>
          )}
          <View style={styles.badgeFila}>
            <View style={[styles.badge, !hayCupo && styles.badgeCompletado]}>
              <Text style={[styles.badgeTexto, !hayCupo && styles.badgeTextoCompletado]}>
                {hayCupo ? `Falta${item.jugadores > 1 ? "n" : ""} ${item.jugadores}` : "Completado"}
              </Text>
            </View>
            {estaInscrito && <Text style={styles.inscripto}>Ya estás inscripto</Text>}
          </View>
          {item.posicionFaltante && (
            <Text style={styles.posicion}>Buscan: {item.posicionFaltante.split(",").join(", ")}</Text>
          )}
          <Text style={styles.nombre} numberOfLines={1}>{item.nombre}</Text>
          <Text style={styles.fecha}>{item.fecha}</Text>
          <Text style={styles.direccion} numberOfLines={1}>📍 {item.direccion}</Text>
          <View style={styles.creadorFila}>
            {item.usuarioImagen ? (
              <Image source={{ uri: urlImagen(item.usuarioImagen) }} style={styles.avatarCreador} />
            ) : (
              <View style={[styles.avatarCreador, styles.avatarCreadorPlaceholder]}>
                <Text style={styles.avatarCreadorTexto}>{item.usuario?.charAt(0).toUpperCase() ?? "?"}</Text>
              </View>
            )}
            <Text style={styles.creadorTexto}>Creado por {item.usuario}</Text>
            {!!item.usuarioTotalResenas && (
              <Text style={styles.creadorRating}>
                ⭐ {(item.usuarioPromedio ?? 0).toFixed(1)} ({item.usuarioTotalResenas})
              </Text>
            )}
          </View>
        </View>
      </Pressable>

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Image
              source={item.image
                ? { uri: item.image }
                : require("../assets/images/arco.jpg")
              }
              style={styles.cardImage}
            />
            <Text style={styles.modalTitle}>{item.nombre}</Text>
            <Text style={styles.modalTexto}>📍 {item.direccion}</Text>
            <View style={[styles.badge, !hayCupo && styles.badgeCompletado, styles.badgeModal]}>
              <Text style={[styles.badgeTexto, !hayCupo && styles.badgeTextoCompletado]}>
                {hayCupo ? `Falta${item.jugadores > 1 ? "n" : ""} ${item.jugadores}` : "Completado"}
              </Text>
            </View>
            {item.posicionFaltante && (
              <Text style={styles.modalTexto}>Posición buscada: {item.posicionFaltante.split(",").join(", ")}</Text>
            )}
            <Text style={styles.modalTexto}>🗓️ {item.fecha}</Text>
            <Text style={styles.modalTexto}>Creado por {item.usuario}</Text>
            {(item.latitud != null && item.longitud != null) && (
              <View style={styles.mapaContenedor}>
                <MapaMarcador latitud={item.latitud} longitud={item.longitud} />
              </View>
            )}
            {estaInscrito && <Text style={styles.inscriptoModal}>Ya estás inscripto a este partido</Text>}
            {esCreador && <Text style={styles.inscriptoModal}>Tú creaste este partido</Text>}

            {esCreador ? (
              <View style={styles.disabledButton}>
                <Text style={styles.botonTextoNeutro}>Partido creado por vos</Text>
              </View>
            ) : estaInscrito ? (
              <Pressable
                style={({ pressed }) => [styles.botonDanger, pressed && styles.pressed]}
                onPress={async () => {
                  if (onDarseDeBaja) {
                    await onDarseDeBaja(item.id);
                  }
                  setModalVisible(false);
                }}
              >
                <Text style={styles.botonTexto}>Darse de baja</Text>
              </Pressable>
            ) : hayCupo && !esCreador ? (
              <Pressable
                style={({ pressed }) => [styles.botonPrimario, pressed && styles.pressed]}
                onPress={async () => {
                  if (onInscribirse && !esCreador) {
                    await onInscribirse(item.id);
                  }
                  setModalVisible(false);
                }}
              >
                <Text style={styles.botonTexto}>Inscribirse</Text>
              </Pressable>
            ) : (
              <View style={styles.disabledButton}>
                <Text style={styles.botonTextoNeutro}>Completado</Text>
              </View>
            )}

            <Pressable
              style={({ pressed }) => [styles.botonCerrar, pressed && styles.pressed]}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.botonCerrarTexto}>Cerrar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
    padding: spacing.md,
    alignItems: "center",
    ...shadow.card,
  },
  cardPressed: {
    opacity: 0.92,
  },
  pressed: {
    opacity: 0.85,
  },
  thumbnail: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    marginRight: spacing.md,
  },
  cardImage: {
    width: "100%",
    height: 140,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
  },
  infoContainer: {
    flex: 1,
  },
  badgeFila: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginBottom: 4,
  },
  badge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    alignSelf: "flex-start",
  },
  badgeModal: {
    marginBottom: spacing.sm,
  },
  badgeCompletado: {
    backgroundColor: "#F1F2F4",
  },
  badgeTexto: {
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: "700",
  },
  badgeTextoCompletado: {
    color: colors.textMuted,
  },
  posicion: {
    fontSize: 13,
    color: colors.primaryDark,
    fontWeight: "600",
    marginBottom: 2,
  },
  preferidoTexto: {
    fontSize: 11,
    color: colors.primaryDark,
    fontWeight: "700",
    marginBottom: 3,
  },
  nombre: {
    ...typography.h3,
    fontSize: 17,
  },
  fecha: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
  },
  direccion: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 2,
  },
  inscripto: {
    fontSize: 12,
    color: colors.primaryDark,
    fontWeight: "700",
  },
  creadorFila: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: spacing.sm,
  },
  creadorTexto: {
    fontSize: 12,
    color: colors.textMuted,
  },
  creadorRating: {
    fontSize: 12,
    fontWeight: "700",
    color: "#b7791f",
    marginLeft: 6,
  },
  avatarCreador: {
    width: 18,
    height: 18,
    borderRadius: 9,
    marginRight: 6,
  },
  avatarCreadorPlaceholder: {
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarCreadorTexto: {
    color: colors.white,
    fontSize: 10,
    fontWeight: "bold",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.45)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContent: {
    width: "85%",
    backgroundColor: colors.card,
    padding: spacing.lg,
    borderRadius: radius.xl,
    alignItems: "center",
    ...shadow.card,
  },
  modalTitle: {
    ...typography.h2,
    marginBottom: 4,
    textAlign: "center",
  },
  modalTexto: {
    fontSize: 14,
    color: colors.text,
    marginBottom: 2,
    textAlign: "center",
  },
  botonPrimario: {
    width: "100%",
    marginTop: spacing.lg,
    paddingVertical: 13,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    alignItems: "center",
  },
  botonDanger: {
    width: "100%",
    marginTop: spacing.lg,
    paddingVertical: 13,
    backgroundColor: colors.danger,
    borderRadius: radius.md,
    alignItems: "center",
  },
  disabledButton: {
    width: "100%",
    marginTop: spacing.lg,
    paddingVertical: 13,
    backgroundColor: "#EDEEF1",
    borderRadius: radius.md,
    alignItems: "center",
  },
  botonTexto: {
    color: colors.white,
    fontWeight: "700",
    fontSize: 15,
  },
  botonTextoNeutro: {
    color: colors.textMuted,
    fontWeight: "700",
    fontSize: 15,
  },
  botonCerrar: {
    width: "100%",
    marginTop: spacing.sm,
    paddingVertical: 12,
    alignItems: "center",
  },
  botonCerrarTexto: {
    color: colors.textMuted,
    fontWeight: "600",
    fontSize: 14,
  },
  inscriptoModal: {
    marginTop: spacing.sm,
    fontSize: 13,
    color: colors.primaryDark,
    fontWeight: "600",
    textAlign: "center",
  },
  mapaContenedor: {
    width: "100%",
    marginTop: spacing.sm,
  },
});