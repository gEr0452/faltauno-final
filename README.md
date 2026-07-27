# FaltaUno — App móvil

App en Expo/React Native para organizar y unirse a partidos de fútbol amateur (FaltaUno).

## Requisitos

- Node.js 18 o superior
- npm
- App **Expo Go** instalada en el celular (o un emulador Android/simulador iOS), en la **misma red WiFi** que la computadora donde corre el backend
- El backend (`faltauno-back`) corriendo — ver su propio README

## Instalación

```bash
npm install
```

## Variables de entorno / configuración

No requiere `.env`. La URL del backend (`API_URL`, en `config/config.tsx`) se calcula **automáticamente** a partir de la IP con la que Expo levanta el servidor de desarrollo (usando `expo-constants`), así que no hace falta editar nada a mano al cambiar de red o de computadora.

Si por algún motivo la detección automática fallara, `config/config.tsx` tiene una IP de respaldo hardcodeada que se puede actualizar manualmente (buscar la propia IP con `ipconfig` en Windows o `ifconfig`/`ip a` en Mac/Linux).

## Correr la app

1. Levantar el backend primero (`npm run dev` en `faltauno-back`).
2. Iniciar el servidor de Expo:

   ```bash
   npx expo start
   ```

3. Escanear el código QR con la app **Expo Go** (Android/iOS), o presionar `a` / `i` en la terminal para abrir en un emulador/simulador.

## Datos de prueba

No hay usuarios de prueba predefinidos: hay que registrar una cuenta nueva desde la pantalla de "Registrarse" la primera vez que se abre la app.

## Librerías externas relevantes

- **expo-router**: navegación basada en archivos.
- **@reduxjs/toolkit** / **react-redux**: manejo de sesión de usuario.
- **expo-secure-store**: persistencia segura de la sesión.
- **expo-image-picker** + **expo-image-manipulator**: selección y redimensionado de la foto de perfil.
- **react-native-webview** + **expo-location**: mapa interactivo (Leaflet/OpenStreetMap) para elegir y mostrar la ubicación de los partidos, sin necesidad de API key.
- **@react-native-community/datetimepicker**: selección de fecha/hora al crear un partido.
- **expo-constants**: detección automática de la IP del backend (ver sección de configuración).

## Funcionalidades principales

- Registro/login de usuarios.
- Crear partidos (cancha, lugar, día/hora, jugadores faltantes, posición/es que faltan, ubicación en el mapa).
- Ver y filtrar partidos disponibles (por lugar, posición y horario), con paginado e inscribirse/darse de baja.
- Pantalla "Partidos" unificada: partidos creados por el usuario e partidos en los que está inscrito.
- Perfil con foto, preferencias y promedio de reseñas recibidas.
- Sistema de reseñas (1 a 5 estrellas) entre jugadores luego de un partido ya jugado.
