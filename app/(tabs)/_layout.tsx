import { Ionicons } from "@expo/vector-icons";
import { Tabs, useRouter } from "expo-router";
import { useEffect } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { loadUserAsync } from "@/store/slices/authSlice";
import { colors, radius } from "@/constants/faltauno-theme";

function IconoTab({ name, focused, color }: { name: keyof typeof Ionicons.glyphMap; focused: boolean; color: string }) {
  return (
    <View
      style={{
        width: 40,
        height: 32,
        borderRadius: radius.pill,
        backgroundColor: focused ? colors.primarySoft : "transparent",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name={name} color={color} size={22} />
    </View>
  );
}

export default function Layout() {
  const dispatch = useAppDispatch();
  const { isAuthenticated } = useAppSelector((state) => state.auth);
  const router = useRouter();
  // Espacio que ocupa la barra de navegación del celular (gestos o botones) abajo de todo
  const insets = useSafeAreaInsets();

  useEffect(() => {
    // Cargar usuario guardado al iniciar
    dispatch(loadUserAsync());
  }, [dispatch]);

  useEffect(() => {
    // Redirigir al login si no está autenticado
    if (!isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, router]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: "#9AA0A6",
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        tabBarStyle: {
          height: 62 + insets.bottom,
          paddingTop: 6,
          paddingBottom: 8 + insets.bottom,
          borderTopWidth: 0,
          backgroundColor: colors.card,
          shadowColor: "#0F172A",
          shadowOpacity: 0.06,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: -2 },
          elevation: 8,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: "Home",
          tabBarIcon: ({ color, focused }) => (
            <IconoTab name={focused ? "home" : "home-outline"} focused={focused} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="crear"
        options={{
          title: "Crear",
          tabBarIcon: ({ color, focused }) => (
            <IconoTab name={focused ? "add-circle" : "add-circle-outline"} focused={focused} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="partidos"
        options={{
          title: "Partidos",
          tabBarIcon: ({ color, focused }) => (
            <IconoTab name={focused ? "football" : "football-outline"} focused={focused} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: "Perfil",
          tabBarIcon: ({ color, focused }) => (
            <IconoTab name={focused ? "person" : "person-outline"} focused={focused} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}