import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { colors, radius } from "@/constants/faltauno-theme";

type Props = {
  latitud?: number | null;
  longitud?: number | null;
};

export default function MapaMarcador({ latitud, longitud }: Props) {
  if (latitud == null || longitud == null) {
    return (
      <View style={[styles.mapa, styles.sinUbicacion]}>
        <Text style={styles.sinUbicacionTexto}>Sin ubicación en el mapa</Text>
      </View>
    );
  }

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
        <style>
          html, body, #mapa { height: 100%; margin: 0; padding: 0; }
        </style>
      </head>
      <body>
        <div id="mapa"></div>
        <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
        <script>
          const mapa = L.map('mapa', { zoomControl: false, attributionControl: false }).setView([${latitud}, ${longitud}], 15);
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(mapa);
          L.marker([${latitud}, ${longitud}]).addTo(mapa);
        </script>
      </body>
    </html>
  `;

  return (
    <View style={styles.mapa}>
      <WebView source={{ html }} style={styles.webview} scrollEnabled={false} />
    </View>
  );
}

const styles = StyleSheet.create({
  mapa: {
    height: 160,
    borderRadius: radius.md,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
  },
  webview: {
    flex: 1,
    backgroundColor: "transparent",
  },
  sinUbicacion: {
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  sinUbicacionTexto: {
    color: colors.textMuted,
    fontSize: 13,
  },
});
