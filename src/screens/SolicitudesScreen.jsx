import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Titulo from "../components/Titulo";
import SolicitudesLocales from "../components/SolicitudesLocales";
import { useGestion } from "../context/GestionContext";

export default function SolicitudesScreen({ setPantallaActual }) {
  const { solicitudesCliente, cambiarEstadoSolicitudAbono, aprobarSolicitudAbono } = useGestion();

  const solicitudesEstaticas = [
    {
      id: "SOL-002",
      empresa: "Carlos Mendoza",
      tipo: "Pago parcial · Factura F-1042",
      fecha: "01/10/2026",
      estado: "Aprobada",
    },
    {
      id: "SOL-003",
      empresa: "Tienda La Esquina",
      tipo: "Solicitud de pago · Factura F-1046",
      fecha: "30/09/2026",
      estado: "En revisión",
    },
  ];

  const listaSincronizada = [
    ...solicitudesCliente.map((s) => ({
      id: s.id,
      empresa: s.cliente || "Cliente Portal",
      tipo: `${s.note || "Solicitud de abono"} · Total: ${s.amount}`,
      fecha: s.date || "Hoy",
      estado: s.status,
      esClienteSync: true,
    })),
    ...solicitudesEstaticas,
  ];

  const getEstadoColor = (estado) => {
    switch (estado) {
      case "Aprobada":
        return { bg: "#dcfce7", text: "#15803d" };
      case "En revisión":
        return { bg: "#fef9c3", text: "#a16207" };
      case "Pendiente":
        return { bg: "#fff1e8", text: "#c2643d" };
      case "Cancelada":
      case "Rechazada":
        return { bg: "#fee2e2", text: "#b91c1c" };
      default:
        return { bg: "#f1f5f9", text: "#475569" };
    }
  };

  const gestionarSolicitud = (item) => {
    if (item.esClienteSync && item.estado === "En revisión") {
      Alert.alert(
        `Solicitud de abono: ${item.id}`,
        `Cliente: ${item.empresa}\n${item.tipo}\n\n¿Deseas aprobar este abono enviado por el cliente? Se aplicará a la deuda correspondiente.`,
        [
          { text: "Cerrar", style: "cancel" },
          {
            text: "Rechazar",
            style: "destructive",
            onPress: () => {
              cambiarEstadoSolicitudAbono(item.id, "Rechazada");
              Alert.alert("Actualizado", "La solicitud fue marcada como Rechazada.");
            },
          },
          {
            text: "Aprobar abono",
            onPress: async () => {
              const resultado = await aprobarSolicitudAbono(item.id);
              Alert.alert(
                resultado.exito ? "Abono Aprobado y Aplicado" : "Error",
                resultado.mensaje
              );
            },
          },
        ]
      );
    } else {
      Alert.alert(item.empresa, `${item.tipo}\nEstado actual: ${item.estado}`);
    }
  };

  const nuevaSolicitud = () => {
    Alert.alert(
      "Nueva solicitud de pago",
      "La solicitud se registrará para que el cliente pueda revisar y confirmar el abono."
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Titulo
          texto="Solicitudes de pago"
          subtitulo="Revisa abonos y confirma pagos de clientes sincronizados"
        />

        <TouchableOpacity
          style={styles.botonCrear}
          onPress={nuevaSolicitud}
          activeOpacity={0.8}
        >
          <Text style={styles.textoBotonCrear}>+ Registrar solicitud de pago</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.botonPush}
          onPress={() => setPantallaActual && setPantallaActual("notificaciones")}
          activeOpacity={0.8}
        >
          <Ionicons
            name="notifications-outline"
            size={18}
            color="#1f6f5b"
            style={{ marginRight: 8 }}
          />
          <Text style={styles.textoBotonPush}>Configurar y probar Avisos Push</Text>
        </TouchableOpacity>

        {/* Gestor de solicitudes locales con persistencia SQLite */}
        <SolicitudesLocales />

        <View style={styles.actividadHeader}>
          <Text style={styles.listaTitulo}>Actividad reciente sincronizada</Text>
          <View style={styles.syncBadge}>
            <View style={styles.syncDot} />
            <Text style={styles.syncBadgeText}>Sincronizado</Text>
          </View>
        </View>

        {listaSincronizada.map((item) => {
          const badge = getEstadoColor(item.estado);
          return (
            <TouchableOpacity
              key={item.id}
              style={styles.card}
              onPress={() => gestionarSolicitud(item)}
              activeOpacity={0.8}
            >
              <View style={styles.cardHeader}>
                <View style={styles.empresaRow}>
                  <Text style={styles.empresa}>{item.empresa}</Text>
                  {item.esClienteSync && (
                    <Text style={styles.clientePortalTag}>Portal Cliente</Text>
                  )}
                </View>
                <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.badgeTexto, { color: badge.text }]}>
                    {item.estado}
                  </Text>
                </View>
              </View>

              <Text style={styles.tipo}>{item.tipo}</Text>
              <View style={styles.cardFooter}>
                <Text style={styles.fecha}>Actualizada: {item.fecha}</Text>
                {item.esClienteSync && item.estado === "En revisión" && (
                  <Text style={styles.accionPrompt}>Toca para aprobar/rechazar</Text>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  content: {
    padding: 16,
    paddingBottom: 24,
  },
  botonCrear: {
    backgroundColor: "#4338ca",
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
    marginBottom: 10,
  },
  textoBotonCrear: {
    color: "#ffffff",
    fontWeight: "bold",
    fontSize: 14,
  },
  botonPush: {
    backgroundColor: "#dceee6",
    borderRadius: 10,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#b6d8cc",
  },
  textoBotonPush: {
    color: "#1f6f5b",
    fontWeight: "bold",
    fontSize: 14,
  },
  actividadHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  listaTitulo: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1e293b",
  },
  syncBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#e6f4ea",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  syncDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#137333",
    marginRight: 4,
  },
  syncBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#137333",
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  empresaRow: {
    flex: 1,
    marginRight: 8,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  empresa: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#1e293b",
  },
  clientePortalTag: {
    fontSize: 10,
    fontWeight: "700",
    color: "#4338ca",
    backgroundColor: "#e0e7ff",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: "hidden",
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeTexto: {
    fontSize: 11,
    fontWeight: "700",
  },
  tipo: {
    fontSize: 13,
    color: "#64748b",
    marginBottom: 6,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 2,
  },
  fecha: {
    fontSize: 12,
    color: "#94a3b8",
  },
  accionPrompt: {
    fontSize: 11,
    color: "#1f6f5b",
    fontWeight: "700",
  },
});
