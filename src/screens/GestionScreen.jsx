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
} from "react-native";
import Titulo from "../components/Titulo";
import { useGestion } from "../context/GestionContext";

export default function GestionScreen({ modulo, setPantallaActual }) {
  const {
    modulos,
    configModulos,
    agregarProducto,
    crearRegistro,
    eliminarRegistro,
    registrarAbono,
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

  const guardarProducto = () => {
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

    agregarProducto(nuevoProducto);
    setModalProductoVisible(false);
    Alert.alert(
      "Producto sincronizado",
      `${nuevoProducto.name} guardado en el estado global y disponible en el catálogo.`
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

  const guardarRegistroGenerico = () => {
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

    crearRegistro(modulo, nuevoItem);
    setModalGenericoVisible(false);
    Alert.alert(
      "Registro sincronizado",
      `Nuevo elemento agregado a ${config.title.toLowerCase()} y sincronizado en toda la app.`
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

  const ejecutarAbono = () => {
    const abonoNum = Number(montoAbono.replace(",", "."));
    if (!Number.isFinite(abonoNum) || abonoNum <= 0) {
      setErrorAbono("Ingresa un monto de abono mayor a 0.");
      return;
    }
    registrarAbono(deudaSeleccionada.id, abonoNum);
    setModalAbonoVisible(false);
    Alert.alert(
      "Abono aplicado",
      `Se abonó $${abonoNum.toFixed(2)} a ${deudaSeleccionada.name}. El saldo pendiente ha sido recalculado en el estado global.`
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
            `¿Deseas eliminar "${item.name}"? Los cambios se sincronizarán inmediatamente.`,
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

        {/* Indicador de sincronización de estado */}
        <View style={styles.syncIndicator}>
          <View style={styles.syncDot} />
          <Text style={styles.syncText}>Estado global sincronizado en tiempo real</Text>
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

        {items.length === 0 ? (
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
                  <Text style={styles.modalSubtitle}>Sincronizado en tiempo real con el catálogo</Text>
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
                <Text style={styles.saveButtonText}>Guardar producto sincronizado</Text>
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
                  <Text style={styles.modalSubtitle}>Sincronización directa en {config.title.toLowerCase()}</Text>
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
                <Text style={styles.saveButtonText}>Guardar en estado sincronizado</Text>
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
              <Text style={styles.saveButtonText}>Aplicar abono</Text>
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
  syncIndicator: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#e6f4ea",
    borderWidth: 1,
    borderColor: "#ceead6",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 14,
    alignSelf: "flex-start",
  },
  syncDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#137333",
    marginRight: 6,
  },
  syncText: {
    color: "#137333",
    fontSize: 11,
    fontWeight: "700",
  },
  actionButton: {
    backgroundColor: "#1f6f5b",
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: "center",
    marginBottom: 22,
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
