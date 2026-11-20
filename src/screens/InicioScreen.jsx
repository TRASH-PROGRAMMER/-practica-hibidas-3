import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Titulo from "../components/Titulo";
import { useGestion } from "../context/GestionContext";

export default function InicioScreen({ usuario, setPantallaActual }) {
  const correoMostrar = usuario?.correo || "yo@live.uleam.edu.ec";
  const {
    metricas,
    modulos,
    pendientesSync,
    sincronizando,
    sincronizarConNube,
  } = useGestion();

  const getModuloConteo = (id) => {
    if (modulos[id]) return modulos[id].length;
    return null;
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Titulo texto="Panel de ventas" subtitulo="Controla tu negocio desde un solo lugar" />

      {/* Tarjeta de bienvenida */}
      <View style={styles.bienvenidaCard}>
        <Text style={styles.saludo}>Hola, {usuario?.nombre || "administrador"}</Text>
        <Text style={styles.correo}>{correoMostrar}</Text>
        <Text style={styles.carrera}>Resumen sincronizado · 02 oct 2026</Text>
      </View>

      {/* Barra de sincronización */}
      <TouchableOpacity
        style={[
          styles.syncBar,
          sincronizando && styles.syncBarActive,
        ]}
        onPress={async () => {
          if (sincronizando) return;
          const res = await sincronizarConNube();
          Alert.alert(
            res.exito ? "Sincronización exitosa" : "Error de sincronización",
            res.mensaje
          );
        }}
        activeOpacity={0.7}
        disabled={sincronizando}
      >
        {sincronizando ? (
          <ActivityIndicator size="small" color="#4338ca" />
        ) : (
          <Ionicons
            name={pendientesSync > 0 ? "cloud-upload-outline" : "cloud-done-outline"}
            size={16}
            color={pendientesSync > 0 ? "#c2643d" : "#1f6f5b"}
          />
        )}
        <Text
          style={[
            styles.syncBarText,
            pendientesSync > 0 && styles.syncBarTextPending,
          ]}
        >
          {sincronizando
            ? "Sincronizando..."
            : pendientesSync > 0
            ? `${pendientesSync} cambios sin sincronizar`
            : "Todo sincronizado con la nube"}
        </Text>
        {pendientesSync > 0 && !sincronizando && (
          <View style={styles.syncBadge}>
            <Text style={styles.syncBadgeText}>{pendientesSync}</Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Métricas o Resumen en tiempo real */}
      <View style={styles.headerFilaMetricas}>
        <Text style={styles.seccionTitulo}>Resumen sincronizado hoy</Text>
        <View style={styles.liveIndicator}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>En vivo</Text>
        </View>
      </View>

      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Text style={styles.statNumero}>{metricas.totalVentasMesFormateado}</Text>
          <Text style={styles.statLabel}>Ventas del mes</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statNumero}>{metricas.pedidosHoy}</Text>
          <Text style={styles.statLabel}>Pedidos hoy</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={[styles.statNumero, { color: "#c2643d" }]}>
            {metricas.totalPorCobrarFormateado}
          </Text>
          <Text style={styles.statLabel}>Por cobrar</Text>
        </View>
      </View>

      {/* Accesos directos rápidos */}
      <Text style={styles.seccionTitulo}>Gestión rápida</Text>
      <View style={styles.accionesContainer}>
        <TouchableOpacity
          style={styles.accionBoton}
          onPress={() => setPantallaActual && setPantallaActual("productos")}
          activeOpacity={0.8}
        >
          <Ionicons name="cube-outline" size={26} color="#1f6f5b" style={styles.accionIcono} />
          <View style={styles.accionTextoContainer}>
            <View style={styles.tituloBadgeFila}>
              <Text style={styles.accionTitulo}>Productos</Text>
              <Text style={styles.conteoBadge}>{modulos.productos?.length || 0}</Text>
            </View>
            <Text style={styles.accionSubtitulo}>
              {metricas.productosActivos} activos en catálogo sincronizado
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.accionBoton}
          onPress={() => setPantallaActual && setPantallaActual("ventas")}
          activeOpacity={0.8}
        >
          <Ionicons name="cash-outline" size={26} color="#1f6f5b" style={styles.accionIcono} />
          <View style={styles.accionTextoContainer}>
            <View style={styles.tituloBadgeFila}>
              <Text style={styles.accionTitulo}>Ventas</Text>
              <Text style={styles.conteoBadge}>{modulos.ventas?.length || 0}</Text>
            </View>
            <Text style={styles.accionSubtitulo}>Registra pedidos y consulta ingresos</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.grid}>
          {[
            ["facturas", "receipt-outline", "Facturas"],
            ["clientes", "people-outline", "Clientes"],
            ["deudas", "document-text-outline", "Deudas"],
            ["solicitudes", "card-outline", "Solicitudes de pago"],
            ["notificaciones", "notifications-outline", "Notificaciones"],
          ].map(([id, iconName, label]) => {
            const conteo = getModuloConteo(id);
            return (
              <TouchableOpacity
                key={id}
                style={styles.gridItem}
                onPress={() => setPantallaActual(id)}
              >
                <View style={styles.gridHeaderItem}>
                  <Ionicons name={iconName} size={22} color="#c2643d" style={styles.gridIcon} />
                  {conteo !== null && (
                    <Text style={styles.miniBadge}>{conteo}</Text>
                  )}
                </View>
                <Text style={styles.gridLabel}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Aviso institucional sincronizado */}
      <View
        style={[
          styles.avisoBox,
          metricas.clientesConDeuda === 0 && styles.avisoBoxOk,
        ]}
      >
        <Text
          style={[
            styles.avisoTitulo,
            metricas.clientesConDeuda === 0 && styles.avisoTituloOk,
          ]}
        >
          {metricas.clientesConDeuda > 0
            ? "Atención de cobros"
            : "Cobros al día"}
        </Text>
        <Text
          style={[
            styles.avisoTexto,
            metricas.clientesConDeuda === 0 && styles.avisoTextoOk,
          ]}
        >
          {metricas.clientesConDeuda > 0
            ? `Tienes ${metricas.clientesConDeuda} clientes con pagos pendientes (${metricas.totalPorCobrarFormateado}). Revisa Deudas para enviarles un recordatorio o registrar abonos.`
            : "¡Excelente! No tienes saldos pendientes por cobrar en este momento."}
        </Text>
      </View>
    </ScrollView>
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
  bienvenidaCard: {
    backgroundColor: "#4338ca",
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#4338ca",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  saludo: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#ffffff",
    marginBottom: 4,
  },
  correo: {
    fontSize: 14,
    color: "#e0e7ff",
    marginBottom: 4,
  },
  carrera: {
    fontSize: 12,
    color: "#c7d2fe",
    fontStyle: "italic",
  },
  headerFilaMetricas: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  seccionTitulo: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1e293b",
  },
  liveIndicator: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#e6f4ea",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#137333",
    marginRight: 5,
  },
  liveText: {
    color: "#137333",
    fontSize: 10,
    fontWeight: "700",
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#ffffff",
    padding: 14,
    borderRadius: 12,
    marginHorizontal: 4,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  statNumero: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#4338ca",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    color: "#64748b",
    textAlign: "center",
  },
  accionesContainer: {
    marginTop: 12,
    marginBottom: 20,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 2,
  },
  gridItem: {
    width: "48%",
    backgroundColor: "#fffdf8",
    borderWidth: 1,
    borderColor: "#e2e5dc",
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
  },
  gridHeaderItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  gridIcon: {
    marginBottom: 0,
  },
  miniBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1f6f5b",
    backgroundColor: "#dceee6",
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 1,
    overflow: "hidden",
  },
  gridLabel: {
    color: "#20352f",
    fontSize: 13,
    fontWeight: "700",
  },
  accionBoton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  accionIcono: {
    marginRight: 14,
  },
  accionTextoContainer: {
    flex: 1,
  },
  tituloBadgeFila: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  accionTitulo: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1e293b",
  },
  conteoBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1f6f5b",
    backgroundColor: "#dceee6",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginRight: 4,
    overflow: "hidden",
  },
  accionSubtitulo: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 2,
  },
  avisoBox: {
    backgroundColor: "#fef3c7",
    borderColor: "#fde68a",
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
  },
  avisoBoxOk: {
    backgroundColor: "#ecfdf5",
    borderColor: "#a7f3d0",
  },
  avisoTitulo: {
    fontSize: 13,
    fontWeight: "700",
    color: "#92400e",
    marginBottom: 4,
  },
  avisoTituloOk: {
    color: "#065f46",
  },
  avisoTexto: {
    fontSize: 12,
    color: "#b45309",
    lineHeight: 18,
  },
  avisoTextoOk: {
    color: "#047857",
  },
  syncBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 20,
    gap: 8,
  },
  syncBarActive: {
    backgroundColor: "#eef2ff",
    borderColor: "#c7d2fe",
  },
  syncBarText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: "#065f46",
  },
  syncBarTextPending: {
    color: "#92400e",
  },
  syncBadge: {
    backgroundColor: "#c2643d",
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 1,
    minWidth: 20,
    alignItems: "center",
  },
  syncBadgeText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "800",
  },
});
