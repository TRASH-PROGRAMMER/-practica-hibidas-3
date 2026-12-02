import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAccessibilitySettings } from "../context/AccessibilityContext";
import { highContrastColors } from "../theme/accessibility";

export default function MenuInferior({ pantallaActual, setPantallaActual, esCliente }) {
  const { width } = useWindowDimensions();
  const { highContrast, screenReaderEnabled } = useAccessibilitySettings();
  const compact = width < 360;
  const items = esCliente
    ? [
        { id: "inicio", titulo: "Portal", icono: "home-outline", iconoActivo: "home" },
        { id: "notificaciones", titulo: "Notificaciones", icono: "notifications-outline", iconoActivo: "notifications" },
        { id: "perfil", titulo: "Cuenta", icono: "person-outline", iconoActivo: "person" },
      ]
    : [
        { id: "inicio", titulo: "Panel", icono: "home-outline", iconoActivo: "home" },
        { id: "ventas", titulo: "Ventas", icono: "cash-outline", iconoActivo: "cash" },
        { id: "analitica", titulo: "Analítica", icono: "stats-chart-outline", iconoActivo: "stats-chart" },
        { id: "solicitudes", titulo: "Pagos", icono: "card-outline", iconoActivo: "card" },
        { id: "notificaciones", titulo: "Notificaciones", icono: "notifications-outline", iconoActivo: "notifications" },
        { id: "perfil", titulo: "Cuenta", icono: "person-outline", iconoActivo: "person" },
      ];
  const pantallaNormalizada =
    pantallaActual === "push"
      ? "notificaciones"
      : ["productos", "facturas", "clientes", "deudas"].includes(pantallaActual)
        ? "ventas"
        : pantallaActual;
  const pantallaActiva =
    esCliente && !["perfil", "notificaciones"].includes(pantallaNormalizada)
      ? "inicio"
      : pantallaNormalizada;

  return (
    <View
      style={[
        styles.container,
        compact && styles.containerCompact,
        highContrast && styles.containerHighContrast,
      ]}
      accessibilityRole="tablist"
      accessibilityLabel="Navegación principal"
    >
      {items.map((item) => {
        const activo = pantallaActiva === item.id;
        const nombreIcono = activo ? item.iconoActivo : item.icono;
        const colorIcono = highContrast
          ? activo
            ? highContrastColors.onAccent
            : highContrastColors.surface
          : activo
            ? "#1f6f5b"
            : "#748078";

        return (
          <TouchableOpacity
            key={item.id}
            style={[
              styles.boton,
              activo && styles.botonActivo,
              highContrast && styles.botonHighContrast,
              activo && highContrast && styles.botonActivoHighContrast,
            ]}
            onPress={() => {
              setPantallaActual(item.id);
              if (screenReaderEnabled) {
                AccessibilityInfo.announceForAccessibility(
                  `${item.titulo} seleccionado`
                );
              }
            }}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityLabel={item.titulo}
            accessibilityHint={`Abre la sección ${item.titulo}`}
            accessibilityState={{ selected: activo }}
          >
            <Ionicons name={nombreIcono} size={20} color={colorIcono} style={styles.icono} />
            <Text
              style={[
                styles.texto,
                compact && styles.textoCompacto,
                activo && styles.textoActivo,
                highContrast && styles.textoHighContrast,
                activo && highContrast && styles.textoActivoHighContrast,
              ]}
            >
              {item.titulo}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    backgroundColor: "#fffdf8",
    borderTopWidth: 1,
    borderTopColor: "#e2e5dc",
    paddingVertical: 8,
    paddingHorizontal: 4,
    paddingBottom: Platform.OS === "ios" ? 24 : 10,
    justifyContent: "space-between",
    alignItems: "center",
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  containerCompact: {
    paddingHorizontal: 2,
  },
  containerHighContrast: {
    backgroundColor: highContrastColors.background,
    borderTopColor: highContrastColors.surface,
    borderTopWidth: 2,
  },
  boton: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    minWidth: 44,
    paddingVertical: 5,
    paddingHorizontal: 1,
    borderRadius: 10,
    flex: 1,
  },
  botonHighContrast: {
    borderWidth: 1,
    borderColor: highContrastColors.surface,
  },
  botonActivoHighContrast: {
    backgroundColor: highContrastColors.accent,
    borderColor: highContrastColors.accent,
  },
  botonActivo: {
    backgroundColor: "#dceee6",
  },
  icono: {
    fontSize: 18,
    marginBottom: 2,
  },
  texto: {
    fontSize: 12,
    fontWeight: "500",
    color: "#748078",
    textAlign: "center",
    flexWrap: "wrap",
  },
  textoCompacto: {
    fontSize: 11,
  },
  textoActivo: {
    color: "#1f6f5b",
    fontWeight: "700",
  },
  textoHighContrast: {
    color: highContrastColors.surface,
    fontWeight: "700",
  },
  textoActivoHighContrast: {
    color: highContrastColors.onAccent,
  },
});
