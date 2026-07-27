import React from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View
} from "react-native";
import { colors, radius, spacing, shadow } from "@/constants/faltauno-theme";

type Tarjeta = {
  id: number;
  cancha?: string;
  lugar?: string;
  dia?: string;
  hora?: string;
  jugadoresFaltantes?: number;
  usuarioId?: number;
  imagen?: string;
  posicionFaltante?: string | null;
};

export default function Partidos({ item }: { item: Tarjeta }) {
  const nombre = item.cancha ?? "Sin nombre";
  const direccion = item.lugar ?? "Sin dirección";
  const fecha = `${item.dia ?? ""} ${item.hora ?? ""}`.trim();
  const jugadores = item.jugadoresFaltantes ?? 0;
  // image puede venir como string (url), como objeto { uri } o como fuente require();
  let imageSource: any = require("../assets/images/pelota.png");
  if (item.imagen) {
    if (typeof item.imagen === "string") {
      imageSource = { uri: item.imagen };
    } else if (typeof item.imagen === "object" && (item.imagen as any).uri) {
      imageSource = item.imagen;
    }
  }

  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
      <Image source={imageSource} style={styles.image} />

      <View style={styles.info}>
        <View style={[styles.badge, jugadores === 0 && styles.badgeCompletado]}>
          <Text style={[styles.badgeTexto, jugadores === 0 && styles.badgeTextoCompletado]}>
            {jugadores > 0 ? `${jugadores} jugador${jugadores > 1 ? "es" : ""}` : "Completado"}
          </Text>
        </View>
        <Text style={styles.nombre} numberOfLines={1}>{nombre}</Text>
        <Text style={styles.text} numberOfLines={1}>📍 {direccion}</Text>
        <Text style={styles.text}>🗓️ {fecha}</Text>
        {item.posicionFaltante && (
          <Text style={styles.posicion}>Buscan: {item.posicionFaltante.split(",").join(", ")}</Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    alignItems: "center",
    ...shadow.card,
  },
  cardPressed: {
    opacity: 0.92,
  },
  image: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    marginRight: spacing.md,
  },
  info: {
    flex: 1,
  },
  badge: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    alignSelf: "flex-start",
    marginBottom: 4,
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
  nombre: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 2,
  },
  text: {
    fontSize: 13,
    color: colors.textMuted,
    marginTop: 1,
  },
  posicion: {
    fontSize: 13,
    color: colors.primaryDark,
    fontWeight: "600",
    marginTop: 2,
  },
});
