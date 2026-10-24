import { StyleSheet, View, Text, TouchableOpacity, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function MenuInferior({ pantallaActual, setPantallaActual, esCliente }) {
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

  return (
    <View style={styles.container}>
      {items.map((item) => {
        const activo = pantallaActual === item.id;
        const nombreIcono = activo ? item.iconoActivo : item.icono;
        const colorIcono = activo ? "#1f6f5b" : "#748078";

        return (
          <TouchableOpacity
            key={item.id}
            style={[styles.boton, activo && styles.botonActivo]}
            onPress={() => setPantallaActual(item.id)}
            activeOpacity={0.7}
          >
            <Ionicons name={nombreIcono} size={20} color={colorIcono} style={styles.icono} />
            <Text
              style={[styles.texto, activo && styles.textoActivo]}
              numberOfLines={1}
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
  boton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    paddingHorizontal: 2,
    borderRadius: 10,
    flex: 1,
  },
  botonActivo: {
    backgroundColor: "#dceee6",
  },
  icono: {
    fontSize: 18,
    marginBottom: 2,
  },
  texto: {
    fontSize: 9.5,
    fontWeight: "500",
    color: "#748078",
  },
  textoActivo: {
    color: "#1f6f5b",
    fontWeight: "700",
  },
});
