import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Switch,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Titulo from "../components/Titulo";
import { useGestion } from "../context/GestionContext";

export default function GestionScreen({ modulo, setPantallaActual }) {
  const {
    cargandoDb,
    sincronizando,
    pendientesSync,
    ultimaSincronizacion,
    modulos,
    configModulos,
    agregarProducto,
    crearRegistro,
    eliminarRegistro,
    registrarAbono,
    sincronizarConNube,
    recuperarRespaldoDeNube,
    simularCambioRemoto,
  } = useGestion();

  const config = configModulos[modulo] || {
    title: "Gestión",
    subtitle: "Módulo administrativo",
    action: "Nuevo registro",
    emptyLabel: "registros",
  };

  const items = modulos[modulo] || [];

  // Modal para Productos
  const [modalProductoVisible, setModalProductoVisible] = useState(false);
  const [formularioProducto, setFormularioProducto] = useState({
    codigo: "",
    nombre: "",
    precio: "",
    stock: "",
    categoria: "",
    activo: true,
  });
  const [erroresProducto, setErroresProducto] = useState({});

  // Modal genérico para Ventas, Facturas, Clientes, Deudas
  const [modalGenericoVisible, setModalGenericoVisible] = useState(false);
  const [formularioGenerico, setFormularioGenerico] = useState({
    nombre: "",
    detalle: "",
    valor: "",
  });
  const [erroresGenerico, setErroresGenerico] = useState({});

  // Modal para Registrar Abono
  const [modalAbonoVisible, setModalAbonoVisible] = useState(false);
  const [deudaSeleccionada, setDeudaSeleccionada] = useState(null);
  const [montoAbono, setMontoAbono] = useState("");
  const [errorAbono, setErrorAbono] = useState("");

  // --- Handlers de Productos ---
  const abrirFormularioProducto = () => {
    setFormularioProducto({
      codigo: "",
      nombre: "",
      precio: "",
      stock: "",
      categoria: "",
      activo: true,
    });
    setErroresProducto({});
    setModalProductoVisible(true);
  };

  const actualizarCampoProducto = (campo, valor) => {
    setFormularioProducto((actual) => ({ ...actual, [campo]: valor }));
    if (erroresProducto[campo]) {
      setErroresProducto((actual) => ({ ...actual, [campo]: "" }));
    }
  };

  const validarProducto = () => {
    const nuevosErrores = {};
    const codigo = formularioProducto.codigo.trim().toUpperCase();
    const precio = Number(formularioProducto.precio.replace(",", "."));
    const stock = Number(formularioProducto.stock);

    if (!codigo) nuevosErrores.codigo = "Escribe un código para identificarlo.";
    else if (items.some((item) => item.code?.toUpperCase() === codigo)) {
      nuevosErrores.codigo = "Ese código ya está registrado.";
    }
    if (formularioProducto.nombre.trim().length < 3) {
      nuevosErrores.nombre = "Escribe un nombre de al menos 3 caracteres.";
    }
    if (!Number.isFinite(precio) || precio <= 0) {
      nuevosErrores.precio = "Ingresa un precio mayor que 0.";
    }
    if (!Number.isInteger(stock) || stock < 0) {
      nuevosErrores.stock = "Usa un número entero igual o mayor que 0.";
    }
    if (!formularioProducto.categoria.trim()) {
      nuevosErrores.categoria = "Indica una categoría.";
    }

    setErroresProducto(nuevosErrores);
    return { nuevosErrores, codigo, precio, stock };
  };

  const guardarProducto = async () => {
    const { nuevosErrores, codigo, precio, stock } = validarProducto();
    if (Object.keys(nuevosErrores).length > 0) return;

    const nuevoProducto = {
      id: `${Date.now()}`,
      code: codigo,
      name: formularioProducto.nombre.trim(),
      detail: `SKU ${codigo} · ${stock} unidades · ${formularioProducto.categoria.trim()} · ${
        formularioProducto.activo ? "Activo" : "Inactivo"
      }`,
      value: `$${precio.toFixed(2)}`,
      price: precio,
      stock,
      category: formularioProducto.categoria.trim(),
      active: formularioProducto.activo,
    };

    await agregarProducto(nuevoProducto);
    setModalProductoVisible(false);
    Alert.alert(
      "Guardado en SQLite",
      `${nuevoProducto.name} persistido en disco y marcado para sincronización con la nube.`
    );
  };

  // --- Handlers de Módulos Genéricos (Ventas, Facturas, Clientes, Deudas) ---
  const abrirFormularioGenerico = () => {
    let placeholderNombre = "";
    let placeholderDetalle = "";
    let placeholderValor = "";

    if (modulo === "ventas") {
      placeholderNombre = `Venta V-0${items.length + 19}`;
      placeholderDetalle = "Cliente mostrador · Hoy";
      placeholderValor = "25.00";
    } else if (modulo === "facturas") {
      placeholderNombre = `Factura F-10${items.length + 49}`;
      placeholderDetalle = "Cliente frecuente · Hoy";
      placeholderValor = "35.00";
    } else if (modulo === "clientes") {
      placeholderNombre = "Nuevo Cliente";
      placeholderDetalle = "cliente@correo.com · 1 compra";
      placeholderValor = "0.00";
    } else if (modulo === "deudas") {
      placeholderNombre = "Cliente con saldo";
      placeholderDetalle = "Vence en 15 días";
      placeholderValor = "30.00";
    }

    setFormularioGenerico({
      nombre: placeholderNombre,
      detalle: placeholderDetalle,
      valor: placeholderValor,
    });
    setErroresGenerico({});
    setModalGenericoVisible(true);
  };

  const guardarRegistroGenerico = async () => {
    const nuevosErrores = {};
    if (!formularioGenerico.nombre.trim()) {
      nuevosErrores.nombre = "El nombre o título es requerido.";
    }
    const valNumerico = Number(formularioGenerico.valor.replace(",", "."));
    if (isNaN(valNumerico) || valNumerico < 0) {
      nuevosErrores.valor = "Ingresa un monto válido.";
    }

    setErroresGenerico(nuevosErrores);
    if (Object.keys(nuevosErrores).length > 0) return;

    const nuevoItem = {
      id: `${Date.now()}`,
      name: formularioGenerico.nombre.trim(),
      detail: formularioGenerico.detalle.trim() || "Registro administrativo",
      value: `$${valNumerico.toFixed(2)}`,
      monto: valNumerico,
      fecha: "Hoy",
    };

    await crearRegistro(modulo, nuevoItem);
    setModalGenericoVisible(false);
    Alert.alert(
      "Guardado en SQLite",
      `Nuevo elemento guardado en la base de datos de ${config.title.toLowerCase()} y listo para sync remoto.`
    );
  };

  const manejarBotonAccion = () => {
    if (modulo === "productos") {
      abrirFormularioProducto();
    } else {
      abrirFormularioGenerico();
    }
  };

  // --- Handlers de Abono para Deudas ---
  const abrirModalAbono = (itemDeuda) => {
    setDeudaSeleccionada(itemDeuda);
    setMontoAbono("");
    setErrorAbono("");
    setModalAbonoVisible(true);
  };

  const ejecutarAbono = async () => {
    const abonoNum = Number(montoAbono.replace(",", "."));
    if (!Number.isFinite(abonoNum) || abonoNum <= 0) {
      setErrorAbono("Ingresa un monto de abono mayor a 0.");
      return;
    }
    await registrarAbono(deudaSeleccionada.id, abonoNum);
    setModalAbonoVisible(false);
    Alert.alert(
      "Abono guardado en SQLite",
      `Se abonó $${abonoNum.toFixed(2)} a ${deudaSeleccionada.name}. Los datos se persistieron en disco y se actualizaron en toda la app.`
    );
  };

  // --- Handlers de Sincronización Remota y Nube ---
  const ejecutarSincronizacion = async () => {
    const res = await sincronizarConNube();
    Alert.alert(
      res.exito ? "Sincronización Exitosa" : "Error de Sincronización",
      res.mensaje
    );
  };

  const probarCambioRemoto = async () => {
    const nuevo = await simularCambioRemoto(modulo);
    if (nuevo) {
      Alert.alert(
        "Sincronización Multi-Dispositivo",
        `Se recibió una actualización remota desde otro dispositivo en el módulo de ${config.title.toLowerCase()}: "${nuevo.name}".\n\nGuardado automáticamente en SQLite y visible en pantalla.`
      );
    } else {
      Alert.alert("Multi-Dispositivo", "Cambio remoto procesado y sincronizado.");
    }
  };

  const restaurarRespaldo = () => {
    Alert.alert(
      "Recuperación tras reinstalación",
      "¿Deseas descargar el respaldo completo de la nube y restaurar la base de datos local SQLite?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Restaurar datos",
          onPress: async () => {
            const res = await recuperarRespaldoDeNube();
            Alert.alert(res.exito ? "Recuperación completada" : "Aviso", res.mensaje);
          },
        },
      ]
    );
  };

  // --- Opciones de elemento ---
  const gestionarElemento = (item) => {
    const botones = [
      { text: "Cerrar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: () => {
          Alert.alert(
            "Confirmar eliminación",
            `¿Deseas eliminar "${item.name}"? Se borrará de SQLite y se actualizará en la nube.`,
            [
              { text: "Cancelar", style: "cancel" },
              {
                text: "Eliminar",
                style: "destructive",
                onPress: () => eliminarRegistro(modulo, item.id),
              },
            ]
          );
        },
      },
    ];

    if (modulo === "deudas") {
      botones.unshift({
        text: "Registrar abono",
        onPress: () => abrirModalAbono(item),
      });
    }

    Alert.alert(item.name, `${item.detail}\nValor: ${item.value}`, botones);
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Titulo texto={config.title} subtitulo={config.subtitle} />

        {/* Panel de Persistencia SQLite y Sincronización Remota (API / Nube) */}
        <View style={styles.syncCard}>
          <View style={styles.syncHeaderRow}>
            <View style={styles.syncStatusLeft}>
              <View
                style={[
                  styles.syncDot,
                  pendientesSync > 0 ? styles.syncDotWarning : styles.syncDotSuccess,
                ]}
              />
              <Text style={styles.syncTitle}>
                {pendientesSync > 0
                  ? `${pendientesSync} cambio(s) pendientes de sync`
                  : "SQLite y Nube Sincronizados"}
              </Text>
            </View>
            <View style={styles.dbBadge}>
              <Text style={styles.dbBadgeText}>gestion_negocio.db</Text>
            </View>
          </View>

          <Text style={styles.syncSubtitle}>
            Persistencia en disco ·{" "}
            {ultimaSincronizacion
              ? `Último sync API: ${new Date(ultimaSincronizacion).toLocaleTimeString()}`
              : "Listo para sincronizar"}
          </Text>

          <View style={styles.syncActionsRow}>
            <TouchableOpacity
              style={[styles.syncButton, sincronizando && styles.syncButtonDisabled]}
              onPress={ejecutarSincronizacion}
              disabled={sincronizando}
              activeOpacity={0.8}
            >
              {sincronizando ? (
                <ActivityIndicator size="small" color="#ffffff" style={{ marginRight: 6 }} />
              ) : (
                <Ionicons
                  name="cloud-upload-outline"
                  size={15}
                  color="#ffffff"
                  style={{ marginRight: 6 }}
                />
              )}
              <Text style={styles.syncButtonText}>
                {sincronizando ? "Sincronizando..." : "Sincronizar con API"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.syncSecondaryButton}
              onPress={probarCambioRemoto}
              activeOpacity={0.8}
            >
              <Ionicons
                name="phone-portrait-outline"
                size={14}
                color="#1f6f5b"
                style={{ marginRight: 4 }}
              />
              <Text style={styles.syncSecondaryButtonText}>Multi-dispositivo</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.syncIconOnlyButton}
              onPress={restaurarRespaldo}
              accessibilityLabel="Restaurar respaldo nube"
              activeOpacity={0.8}
            >
              <Ionicons name="refresh-outline" size={16} color="#748078" />
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity
          style={styles.actionButton}
          onPress={manejarBotonAccion}
          accessibilityRole="button"
          accessibilityLabel={`Crear ${config.title.toLowerCase()}`}
          activeOpacity={0.8}
        >
          <Text style={styles.actionButtonText}>+ {config.action}</Text>
        </TouchableOpacity>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Resumen de {config.title.toLowerCase()}</Text>
          <Text style={styles.count}>{items.length}</Text>
        </View>

        {cargandoDb ? (
          <View style={styles.loadingState}>
            <ActivityIndicator size="small" color="#1f6f5b" />
            <Text style={styles.loadingText}>Cargando registros desde SQLite...</Text>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>Aún no tienes {config.emptyLabel}</Text>
            <Text style={styles.emptyText}>Crea el primer registro para comenzar.</Text>
          </View>
        ) : (
          items.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.card}
              onPress={() => gestionarElemento(item)}
              activeOpacity={0.8}
            >
              <View style={styles.cardBody}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemDetail}>{item.detail}</Text>
              </View>
              <View style={styles.cardValueContainer}>
                <Text style={styles.itemValue}>{item.value}</Text>
                <Text style={styles.cardActionHint}>Opciones</Text>
              </View>
            </TouchableOpacity>
          ))
        )}

        <TouchableOpacity style={styles.backButton} onPress={() => setPantallaActual("inicio")}>
          <Text style={styles.backButtonText}>Volver al panel</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* MODAL 1: NUEVO PRODUCTO */}
      <Modal
        visible={modalProductoVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalProductoVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleContainer}>
                <Text style={styles.modalIcon}>+</Text>
                <View>
                  <Text style={styles.modalTitle}>Nuevo producto</Text>
                  <Text style={styles.modalSubtitle}>Persistido en SQLite y sincronizado con catálogo</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setModalProductoVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Cerrar formulario"
                style={styles.closeButton}
              >
                <Text style={styles.closeButtonText}>×</Text>
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.formContent}>
              <CampoProducto
                icono="#"
                etiqueta="Código"
                placeholder="Ej. CAF-500"
                value={formularioProducto.codigo}
                onChangeText={(value) => actualizarCampoProducto("codigo", value)}
                error={erroresProducto.codigo}
                autoCapitalize="characters"
              />
              <CampoProducto
                icono="Aa"
                etiqueta="Nombre"
                placeholder="Ej. Café molido 500 g"
                value={formularioProducto.nombre}
                onChangeText={(value) => actualizarCampoProducto("nombre", value)}
                error={erroresProducto.nombre}
              />
              <View style={styles.fieldRow}>
                <View style={styles.halfField}>
                  <CampoProducto
                    icono="$"
                    etiqueta="Precio"
                    placeholder="0.00"
                    value={formularioProducto.precio}
                    onChangeText={(value) => actualizarCampoProducto("precio", value)}
                    error={erroresProducto.precio}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={styles.halfField}>
                  <CampoProducto
                    icono="#"
                    etiqueta="Stock"
                    placeholder="0"
                    value={formularioProducto.stock}
                    onChangeText={(value) => actualizarCampoProducto("stock", value)}
                    error={erroresProducto.stock}
                    keyboardType="number-pad"
                  />
                </View>
              </View>
              <CampoProducto
                icono="◇"
                etiqueta="Categoría"
                placeholder="Ej. Alimentos"
                value={formularioProducto.categoria}
                onChangeText={(value) => actualizarCampoProducto("categoria", value)}
                error={erroresProducto.categoria}
              />

              <View style={styles.activeRow}>
                <View style={styles.activeTextContainer}>
                  <Text style={styles.activeIcon}>✓</Text>
                  <View>
                    <Text style={styles.activeTitle}>Producto activo</Text>
                    <Text style={styles.activeDescription}>Visible en el portal de clientes y ventas</Text>
                  </View>
                </View>
                <Switch
                  value={formularioProducto.activo}
                  onValueChange={(value) => actualizarCampoProducto("activo", value)}
                  trackColor={{ false: "#d7ddd8", true: "#a8d5c3" }}
                  thumbColor={formularioProducto.activo ? "#1f6f5b" : "#f4f4f4"}
                  accessibilityLabel="Producto activo"
                />
              </View>

              {Object.keys(erroresProducto).some((campo) => erroresProducto[campo]) && (
                <Text style={styles.formErrorSummary}>Revisa los campos marcados para guardar el producto.</Text>
              )}

              <TouchableOpacity
                style={styles.saveButton}
                onPress={guardarProducto}
                accessibilityRole="button"
                accessibilityLabel="Guardar producto"
                activeOpacity={0.8}
              >
                <Text style={styles.saveButtonIcon}>✓</Text>
                <Text style={styles.saveButtonText}>Guardar producto en SQLite</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL 2: FORMULARIO GENÉRICO (VENTAS, FACTURAS, CLIENTES, DEUDAS) */}
      <Modal
        visible={modalGenericoVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalGenericoVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleContainer}>
                <Text style={styles.modalIcon}>+</Text>
                <View>
                  <Text style={styles.modalTitle}>{config.action}</Text>
                  <Text style={styles.modalSubtitle}>Persistente en SQLite ({config.title.toLowerCase()})</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setModalGenericoVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Cerrar formulario"
                style={styles.closeButton}
              >
                <Text style={styles.closeButtonText}>×</Text>
              </TouchableOpacity>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.formContent}>
              <CampoProducto
                icono="Aa"
                etiqueta="Nombre o Identificador"
                placeholder="Ej. Carlos Mendoza o V-019"
                value={formularioGenerico.nombre}
                onChangeText={(value) =>
                  setFormularioGenerico((prev) => ({ ...prev, nombre: value }))
                }
                error={erroresGenerico.nombre}
              />

              <CampoProducto
                icono="≡"
                etiqueta="Detalle o Descripción"
                placeholder="Ej. Factura F-1048 · Vence pronto"
                value={formularioGenerico.detalle}
                onChangeText={(value) =>
                  setFormularioGenerico((prev) => ({ ...prev, detalle: value }))
                }
                error={erroresGenerico.detalle}
              />

              <CampoProducto
                icono="$"
                etiqueta="Monto o Valor ($)"
                placeholder="0.00"
                value={formularioGenerico.valor}
                onChangeText={(value) =>
                  setFormularioGenerico((prev) => ({ ...prev, valor: value }))
                }
                error={erroresGenerico.valor}
                keyboardType="decimal-pad"
              />

              <TouchableOpacity
                style={styles.saveButton}
                onPress={guardarRegistroGenerico}
                accessibilityRole="button"
                accessibilityLabel="Guardar registro"
                activeOpacity={0.8}
              >
                <Text style={styles.saveButtonIcon}>✓</Text>
                <Text style={styles.saveButtonText}>Guardar en SQLite y sincronizar</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL 3: REGISTRAR ABONO (DEUDAS) */}
      <Modal
        visible={modalAbonoVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setModalAbonoVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <View style={styles.abonoCard}>
            <Text style={styles.modalTitle}>Registrar abono a deuda</Text>
            <Text style={styles.modalSubtitle}>
              Cliente: {deudaSeleccionada?.name} · Saldo actual: {deudaSeleccionada?.value}
            </Text>

            <View style={{ marginVertical: 14 }}>
              <CampoProducto
                icono="$"
                etiqueta="Monto del abono"
                placeholder="Ej. 10.00"
                value={montoAbono}
                onChangeText={(val) => {
                  setMontoAbono(val);
                  setErrorAbono("");
                }}
                error={errorAbono}
                keyboardType="decimal-pad"
              />
            </View>

            <TouchableOpacity style={styles.saveButton} onPress={ejecutarAbono}>
              <Text style={styles.saveButtonIcon}>✓</Text>
              <Text style={styles.saveButtonText}>Aplicar abono en SQLite</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelAbonoButton}
              onPress={() => setModalAbonoVisible(false)}
            >
              <Text style={styles.cancelAbonoText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function CampoProducto({ icono, etiqueta, error, ...inputProps }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>
        <Text style={styles.fieldIcon}>{icono} </Text>
        {etiqueta}
      </Text>
      <TextInput
        {...inputProps}
        style={[styles.input, error && styles.inputError]}
        placeholderTextColor="#9aa59d"
        accessibilityLabel={etiqueta}
      />
      {error ? <Text style={styles.errorText}>! {error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f6f7f2" },
  content: { padding: 16, paddingBottom: 28 },
  syncCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  syncHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  syncStatusLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  syncDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 7,
  },
  syncDotSuccess: {
    backgroundColor: "#16a34a",
  },
  syncDotWarning: {
    backgroundColor: "#ea580c",
  },
  syncTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1e293b",
  },
  dbBadge: {
    backgroundColor: "#f1f5f9",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  dbBadgeText: {
    fontSize: 10,
    color: "#475569",
    fontWeight: "600",
  },
  syncSubtitle: {
    fontSize: 11,
    color: "#64748b",
    marginBottom: 12,
  },
  syncActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  syncButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#4338ca",
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  syncButtonDisabled: {
    opacity: 0.7,
  },
  syncButtonText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
  syncSecondaryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#dceee6",
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: "#b6d8cc",
  },
  syncSecondaryButtonText: {
    color: "#1f6f5b",
    fontSize: 12,
    fontWeight: "700",
  },
  syncIconOnlyButton: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 8,
    width: 36,
    height: 36,
  },
  actionButton: {
    backgroundColor: "#1f6f5b",
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: "center",
    marginBottom: 20,
  },
  actionButtonText: { color: "#fffdf5", fontWeight: "700", fontSize: 14 },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: "#20352f" },
  count: {
    minWidth: 28,
    textAlign: "center",
    color: "#1f6f5b",
    backgroundColor: "#dceee6",
    borderRadius: 14,
    paddingVertical: 4,
    fontWeight: "700",
  },
  loadingState: {
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  loadingText: {
    color: "#64748b",
    fontSize: 13,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fffdf8",
    borderWidth: 1,
    borderColor: "#e2e5dc",
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
  },
  cardBody: { flex: 1, marginRight: 10 },
  itemName: { color: "#20352f", fontWeight: "700", fontSize: 15 },
  itemDetail: { color: "#748078", fontSize: 12, marginTop: 5 },
  cardValueContainer: { alignItems: "flex-end" },
  itemValue: { color: "#c2643d", fontWeight: "800", fontSize: 15 },
  cardActionHint: { color: "#1f6f5b", fontSize: 10, fontWeight: "700", marginTop: 4 },
  emptyState: {
    backgroundColor: "#fffdf8",
    borderWidth: 1,
    borderColor: "#e2e5dc",
    borderRadius: 10,
    padding: 24,
    alignItems: "center",
  },
  emptyTitle: { color: "#20352f", fontSize: 15, fontWeight: "700" },
  emptyText: { color: "#748078", fontSize: 13, marginTop: 6 },
  backButton: { alignItems: "center", paddingVertical: 18 },
  backButtonText: { color: "#1f6f5b", fontWeight: "700" },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(24, 37, 32, 0.46)",
  },
  modalCard: {
    maxHeight: "94%",
    backgroundColor: "#fffdf8",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 20,
  },
  abonoCard: {
    backgroundColor: "#fffdf8",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 22,
    paddingBottom: 34,
  },
  cancelAbonoButton: {
    marginTop: 10,
    alignItems: "center",
    paddingVertical: 10,
  },
  cancelAbonoText: {
    color: "#748078",
    fontSize: 13,
    fontWeight: "700",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e8df",
  },
  modalTitleContainer: { flexDirection: "row", alignItems: "center", flex: 1 },
  modalIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#dceee6",
    color: "#1f6f5b",
    fontSize: 26,
    lineHeight: 35,
    textAlign: "center",
    fontWeight: "700",
    marginRight: 11,
  },
  modalTitle: { color: "#20352f", fontSize: 20, fontWeight: "800" },
  modalSubtitle: { color: "#748078", fontSize: 12, marginTop: 3 },
  closeButton: { padding: 3, marginLeft: 10 },
  closeButtonText: { color: "#748078", fontSize: 30, lineHeight: 28 },
  formContent: { padding: 20, paddingBottom: 30 },
  field: { marginBottom: 14, flex: 1 },
  fieldRow: { flexDirection: "row", gap: 10 },
  halfField: { flex: 1 },
  fieldLabel: { color: "#20352f", fontSize: 13, fontWeight: "700", marginBottom: 6 },
  fieldIcon: { color: "#c2643d", fontWeight: "800" },
  input: {
    borderWidth: 1,
    borderColor: "#d7ddd8",
    borderRadius: 9,
    backgroundColor: "#ffffff",
    color: "#20352f",
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  inputError: { borderColor: "#c2643d", backgroundColor: "#fff8f3" },
  errorText: { color: "#b65335", fontSize: 11, marginTop: 4 },
  activeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#e5e8df",
    paddingTop: 15,
    marginTop: 2,
    marginBottom: 18,
  },
  activeTextContainer: { flexDirection: "row", alignItems: "center", flex: 1 },
  activeIcon: {
    color: "#1f6f5b",
    backgroundColor: "#dceee6",
    borderRadius: 14,
    width: 28,
    height: 28,
    lineHeight: 28,
    textAlign: "center",
    fontWeight: "800",
    marginRight: 9,
  },
  activeTitle: { color: "#20352f", fontSize: 13, fontWeight: "700" },
  activeDescription: { color: "#748078", fontSize: 11, marginTop: 3 },
  formErrorSummary: {
    color: "#b65335",
    backgroundColor: "#fff1e8",
    borderRadius: 8,
    padding: 10,
    fontSize: 12,
    marginBottom: 12,
  },
  saveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1f6f5b",
    borderRadius: 10,
    paddingVertical: 14,
  },
  saveButtonIcon: { color: "#fffdf5", fontSize: 16, fontWeight: "800", marginRight: 7 },
  saveButtonText: { color: "#fffdf5", fontSize: 14, fontWeight: "800" },
});
