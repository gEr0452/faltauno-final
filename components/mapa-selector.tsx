import React, { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView, WebViewMessageEvent } from "react-native-webview";
import * as Location from "expo-location";
import { colors, radius, spacing } from "@/constants/faltauno-theme";

type Props = {
  latitud: number | null;
  longitud: number | null;
  onLocationSelected: (latitud: number, longitud: number) => void;
};

export type MapaSelectorHandle = {
  moverMarcador: (lat: number, lng: number) => void;
};

const LAT_INICIAL = -34.6037;
const LNG_INICIAL = -58.3816;

function construirHtml(lat: number, lng: number) {
  return `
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
          const mapa = L.map('mapa').setView([${lat}, ${lng}], 14);
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(mapa);
          let marcador = L.marker([${lat}, ${lng}]).addTo(mapa);

          function moverMarcador(lat, lng) {
            marcador.setLatLng([lat, lng]);
            window.ReactNativeWebView.postMessage(JSON.stringify({ lat, lng }));
          }

          mapa.on('click', (e) => moverMarcador(e.latlng.lat, e.latlng.lng));

          function recibirMensaje(e) {
            const datos = JSON.parse(e.data);
            if (datos.lat != null && datos.lng != null) {
              mapa.setView([datos.lat, datos.lng], 15);
              moverMarcador(datos.lat, datos.lng);
            }
          }
          document.addEventListener('message', recibirMensaje);
          window.addEventListener('message', recibirMensaje);
        </script>
      </body>
    </html>
  `;
}

export default forwardRef<MapaSelectorHandle, Props>(function MapaSelector(
  { latitud, longitud, onLocationSelected },
  ref
) {
  const webviewRef = useRef<WebView>(null);
  const [buscandoUbicacion, setBuscandoUbicacion] = useState(false);
  const htmlInicial = construirHtml(latitud ?? LAT_INICIAL, longitud ?? LNG_INICIAL);

  useImperativeHandle(ref, () => ({
    moverMarcador: (lat: number, lng: number) => {
      webviewRef.current?.postMessage(JSON.stringify({ lat, lng }));
    },
  }));

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const { lat, lng } = JSON.parse(event.nativeEvent.data);
      onLocationSelected(lat, lng);
    } catch (err) {
      console.error("Error al leer la ubicación seleccionada:", err);
    }
  };

  const usarUbicacionActual = async () => {
    try {
      setBuscandoUbicacion(true);
      const permiso = await Location.requestForegroundPermissionsAsync();
      if (!permiso.granted) {
        Alert.alert("Permiso requerido", "Necesitamos acceso a tu ubicación para usar este atajo");
        return;
      }

      const posicion = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = posicion.coords;
      onLocationSelected(latitude, longitude);
      webviewRef.current?.postMessage(JSON.stringify({ lat: latitude, lng: longitude }));
    } catch (err) {
      console.error("Error al obtener la ubicación actual:", err);
      Alert.alert("Error", "No se pudo obtener tu ubicación actual");
    } finally {
      setBuscandoUbicacion(false);
    }
  };

  return (
    <View>
      <View style={styles.mapa}>
        <WebView
          ref={webviewRef}
          source={{ html: htmlInicial }}
          style={styles.webview}
          onMessage={onMessage}
        />
      </View>
      <Pressable style={({ pressed }) => [styles.boton, pressed && styles.pressed]} onPress={usarUbicacionActual} disabled={buscandoUbicacion}>
        {buscandoUbicacion ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.botonTexto}>📍 Usar mi ubicación actual</Text>
        )}
      </Pressable>
      <Text style={styles.ayuda}>
        El marcador se mueve solo al escribir el lugar, o tocá el mapa para ajustarlo a mano
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  mapa: {
    height: 220,
    borderRadius: radius.md,
    overflow: "hidden",
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  webview: {
    flex: 1,
  },
  boton: {
    backgroundColor: colors.primary,
    paddingVertical: 11,
    borderRadius: radius.md,
    alignItems: "center",
  },
  pressed: {
    opacity: 0.85,
  },
  botonTexto: {
    color: colors.white,
    fontWeight: "700",
    fontSize: 14,
  },
  ayuda: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: spacing.xs,
    textAlign: "center",
  },
});
