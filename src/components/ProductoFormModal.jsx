import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  convertirCostoAUsd,
  EXCHANGE_RATE_ATTRIBUTION_TEXT,
  EXCHANGE_RATE_PROVIDER_URL,
  MONEDAS_COMUNES,
  obtenerMonedaInfo,
  TASAS_RESPALDO_LOCAL,
} from "../services/currency/ExchangeRateService";
import { exchangeRateRepository } from "../repositories/ExchangeRateRepository";
import {
  appObserver,
  getNetworkState,
  publishOperationEvent,
} from "../services/observers/AppObserver";

const FORMULARIO_INICIAL = {
  codigo: "",
  nombre: "",
  moneda: "USD",
  costo: "",
  stock: "",
  categoria: "",
  activo: true,
};

function crearClaveIdempotencia() {
  return `producto-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2)}`;
}

async function sincronizarTasas(signal, onUpdate) {
  const startedAt = Date.now();
  publishOperationEvent("exchange-rates.load", "started");

  try {
    const localData = await exchangeRateRepository.obtenerTasasGuardadasLocal();
    if (signal.aborted) {
      publishOperationEvent("exchange-rates.load", "cancelled", startedAt);
      return;
    }

    if (localData) {
      onUpdate({
        rates: localData.rates,
        fechaFormateada: localData.fechaFormateada,
        origen: "guardada",
        error: "",
        actualizando: true,
      });
    }

    const res = await exchangeRateRepository.obtenerTasasCambio({ signal });
    if (signal.aborted || res?.cancelado) {
      publishOperationEvent("exchange-rates.load", "cancelled", startedAt);
      return;
    }

    onUpdate({
      rates: res.rates,
      fechaFormateada: res.fechaFormateada,
      origen: res.estado,
      error: res.error || "",
      actualizando: false,
    });
    publishOperationEvent("exchange-rates.load", "completed", startedAt, {
      source: res.estado,
    });
  } catch (error) {
    if (signal.aborted) {
      publishOperationEvent("exchange-rates.load", "cancelled", startedAt);
      return;
    }

    const message = error?.message || "No se pudieron cargar las tasas.";
    onUpdate({
      rates: TASAS_RESPALDO_LOCAL.rates,
      fechaFormateada: "",
      origen: "respaldo",
      error: message,
      actualizando: false,
    });
    publishOperationEvent("exchange-rates.load", "failed", startedAt, {
      errorName: error?.name || "Error",
      message,
    });
  }
}

export default function ProductoFormModal({
  visible,
  productosExistentes = [],
  onClose,
  onGuardar,
}) {
  const [formulario, setFormulario] = useState(FORMULARIO_INICIAL);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState("");

  const [buscandoMoneda, setBuscandoMoneda] = useState(false);
  const [filtroMoneda, setFiltroMoneda] = useState("");

  const claveIdempotenciaRef = useRef(null);
  const guardadoEnCursoRef = useRef(false);
  const [estadoTasa, setEstadoTasa] = useState({
    rates: TASAS_RESPALDO_LOCAL.rates,
    fechaFormateada: "",
    origen: "guardada", // "en_linea" | "guardada"
    error: "",
    actualizando: false,
  });
  const [estadoRed, setEstadoRed] = useState(getNetworkState);

  const controllerRef = useRef(null);

  useEffect(() => {
    let active = true;
    const unsubscribe = appObserver.subscribe((event) => {
      if (event.type === "network.state.changed") {
        setEstadoRed(event);
      }
    });

    Promise.resolve().then(() => {
      const estadoActual = getNetworkState();
      if (active && estadoActual) {
        setEstadoRed(estadoActual);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const resetFormulario = useCallback(() => {
    setFormulario(FORMULARIO_INICIAL);
    setErrores({});
    setGuardando(false);
    setErrorGuardar("");
    setBuscandoMoneda(false);
    setFiltroMoneda("");
    claveIdempotenciaRef.current = null;
  }, []);

  const handleCerrar = useCallback(() => {
    if (guardadoEnCursoRef.current) return;
    resetFormulario();
    onClose();
  }, [onClose, resetFormulario]);

  const handleActualizarTasasManual = () => {
    if (controllerRef.current) {
      controllerRef.current.abort();
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    setEstadoTasa((prev) => ({ ...prev, actualizando: true }));
    sincronizarTasas(controller.signal, setEstadoTasa);
  };

  useEffect(() => {
    if (!visible) return undefined;

    const controller = new AbortController();
    controllerRef.current = controller;

    sincronizarTasas(controller.signal, (nuevoEstado) => {
      setEstadoTasa(nuevoEstado);
    });

    return () => {
      controller.abort();
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    };
  }, [visible]);

  const monedaSeleccionadaInfo = useMemo(
    () => obtenerMonedaInfo(formulario.moneda),
    [formulario.moneda]
  );

  const conversion = useMemo(
    () =>
      convertirCostoAUsd(
        formulario.costo,
        formulario.moneda,
        estadoTasa.rates
      ),
    [formulario.costo, formulario.moneda, estadoTasa.rates]
  );

  const monedasRapidas = useMemo(() => {
    const yaIncluida = MONEDAS_COMUNES.some(
      (m) => m.codigo === formulario.moneda
    );
    if (yaIncluida) return MONEDAS_COMUNES;
    return [monedaSeleccionadaInfo, ...MONEDAS_COMUNES];
  }, [formulario.moneda, monedaSeleccionadaInfo]);

  const catalogoTodasMonedas = useMemo(() => {
    const codigosDisponibles = Object.keys(estadoTasa.rates || {});
    const comunesSet = new Set(MONEDAS_COMUNES.map((m) => m.codigo));
    const extras = codigosDisponibles
      .filter((code) => !comunesSet.has(code))
      .sort()
      .map((code) => obtenerMonedaInfo(code));

    const todas = [...MONEDAS_COMUNES.filter((m) => estadoTasa.rates?.[m.codigo] !== undefined || m.codigo === "USD"), ...extras];
    const query = filtroMoneda.trim().toUpperCase();
    if (!query) return todas;

    return todas.filter(
      (item) =>
        item.codigo.includes(query) ||
        item.nombre.toUpperCase().includes(query)
    );
  }, [estadoTasa.rates, filtroMoneda]);

  const actualizarCampo = (campo, valor) => {
    setFormulario((actual) => ({ ...actual, [campo]: valor }));
    setErrorGuardar("");
    if (errores[campo]) {
      setErrores((actual) => ({ ...actual, [campo]: "" }));
    }
  };

  const validar = () => {
    const nuevosErrores = {};
    const codigo = formulario.codigo.trim().toUpperCase();
    const stock = Number(formulario.stock);

    if (!codigo) {
      nuevosErrores.codigo = "Escribe un código para identificarlo.";
    } else if (
      productosExistentes.some((item) => item.code?.toUpperCase() === codigo)
    ) {
      nuevosErrores.codigo = "Ese código ya está registrado.";
    }

    if (formulario.nombre.trim().length < 3) {
      nuevosErrores.nombre = "Escribe un nombre de al menos 3 caracteres.";
    }

    if (!conversion.tieneTasa) {
      nuevosErrores.costo = "No hay tasa de cambio disponible para esta moneda.";
    } else if (!conversion.valido || conversion.precioUsd <= 0) {
      nuevosErrores.costo = `Ingresa un costo válido en ${formulario.moneda} mayor que 0.`;
    }

    if (!Number.isInteger(stock) || stock < 0) {
      nuevosErrores.stock = "Usa un número entero igual o mayor que 0.";
    }

    if (!formulario.categoria.trim()) {
      nuevosErrores.categoria = "Indica una categoría.";
    }

    setErrores(nuevosErrores);
    return { nuevosErrores, codigo, stock };
  };

  const handleGuardar = async () => {
    if (guardadoEnCursoRef.current) return;
    const { nuevosErrores, codigo, stock } = validar();
    if (Object.keys(nuevosErrores).length > 0) return;

    const startedAt = Date.now();
    publishOperationEvent("product.save", "started");
    guardadoEnCursoRef.current = true;
    setGuardando(true);
    setErrorGuardar("");
    try {
      if (!claveIdempotenciaRef.current) {
        claveIdempotenciaRef.current = crearClaveIdempotencia();
      }

      const costoDetalle =
        conversion.monedaOrigen !== "USD"
          ? ` · Costo ${conversion.costoFormateado} ${conversion.monedaOrigen}`
          : "";

      const nuevoProducto = {
        id: claveIdempotenciaRef.current,
        idempotencyKey: claveIdempotenciaRef.current,
        code: codigo,
        name: formulario.nombre.trim(),
        detail: `SKU ${codigo} · ${stock} unidades · ${formulario.categoria.trim()}${costoDetalle} · ${
          formulario.activo ? "Activo" : "Inactivo"
        }`,
        value: conversion.precioValor,
        price: conversion.precioUsd,
        stock,
        category: formulario.categoria.trim(),
        active: formulario.activo,
      };

      await onGuardar(nuevoProducto);
      publishOperationEvent("product.save", "completed", startedAt);
      resetFormulario();
    } catch (error) {
      const message =
        error?.message || "No se pudo guardar el producto. Inténtalo otra vez.";
      setErrorGuardar(message);
      publishOperationEvent("product.save", "failed", startedAt, {
        errorName: error?.name || "Error",
        message,
      });
    } finally {
      guardadoEnCursoRef.current = false;
      setGuardando(false);
    }
  };

  const abrirEnlaceProveedor = async () => {
    try {
      const puedeAbrir = await Linking.canOpenURL(EXCHANGE_RATE_PROVIDER_URL);
      if (puedeAbrir) {
        await Linking.openURL(EXCHANGE_RATE_PROVIDER_URL);
      } else {
        Alert.alert(
          "ExchangeRate-API",
          `Sitio oficial del proveedor:\n${EXCHANGE_RATE_PROVIDER_URL}`
        );
      }
    } catch {
      Alert.alert(
        "ExchangeRate-API",
        `Sitio oficial del proveedor:\n${EXCHANGE_RATE_PROVIDER_URL}`
      );
    }
  };

  const esEnLinea = estadoTasa.origen === "en_linea";

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleCerrar}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <View style={styles.modalTitleContainer}>
              <Text style={styles.modalIcon}>
                {buscandoMoneda ? "⇄" : "+"}
              </Text>
              <View style={styles.modalHeaderCopy}>
                <Text style={styles.modalTitle}>
                  {buscandoMoneda ? "Moneda de origen" : "Nuevo producto"}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {buscandoMoneda
                    ? "Selecciona la moneda del costo; se guardará en USD"
                    : "Persistido en SQLite con precio guardado en USD"}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={buscandoMoneda ? () => setBuscandoMoneda(false) : handleCerrar}
              accessibilityRole="button"
              accessibilityLabel={
                buscandoMoneda ? "Volver al formulario" : "Cerrar formulario"
              }
              style={styles.closeButton}
            >
              <Text style={styles.closeButtonText}>
                {buscandoMoneda ? "←" : "×"}
              </Text>
            </TouchableOpacity>
          </View>

          {buscandoMoneda ? (
            <View style={styles.pickerContainer}>
              <TextInput
                style={styles.searchCurrencyInput}
                placeholder="Buscar código o país (ej. EUR, COP, PEN)..."
                placeholderTextColor="#9aa59d"
                value={filtroMoneda}
                onChangeText={setFiltroMoneda}
                autoCapitalize="characters"
                accessibilityLabel="Buscar moneda de origen"
              />
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.currencyListContent}
              >
                {catalogoTodasMonedas.map((mon) => {
                  const activa = formulario.moneda === mon.codigo;
                  const rateVal = estadoTasa.rates?.[mon.codigo];
                  return (
                    <TouchableOpacity
                      key={mon.codigo}
                      style={[
                        styles.currencyRowItem,
                        activa && styles.currencyRowItemActive,
                      ]}
                      onPress={() => {
                        actualizarCampo("moneda", mon.codigo);
                        setBuscandoMoneda(false);
                      }}
                    >
                      <View>
                        <Text
                          style={[
                            styles.currencyRowCode,
                            activa && styles.currencyRowTextActive,
                          ]}
                        >
                          {mon.codigo}
                          {mon.nombre !== mon.codigo ? ` · ${mon.nombre}` : ""}
                        </Text>
                        {rateVal ? (
                          <Text style={styles.currencyRowRate}>
                            1 USD = {rateVal} {mon.codigo}
                          </Text>
                        ) : null}
                      </View>
                      {activa && (
                        <Ionicons
                          name="checkmark-circle"
                          size={20}
                          color="#1f6f5b"
                        />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          ) : (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.formContent}
            >
              <CampoFormulario
                icono="#"
                etiqueta="Código"
                placeholder="Ej. CAF-500"
                value={formulario.codigo}
                onChangeText={(value) => actualizarCampo("codigo", value)}
                error={errores.codigo}
                autoCapitalize="characters"
              />
              <CampoFormulario
                icono="Aa"
                etiqueta="Nombre"
                placeholder="Ej. Café molido 500 g"
                value={formulario.nombre}
                onChangeText={(value) => actualizarCampo("nombre", value)}
                error={errores.nombre}
              />

              {/* Selector de moneda de origen */}
              <View style={styles.currencySelectorBlock}>
                <View style={styles.currencyHeaderRow}>
                  <Text style={styles.fieldLabel}>
                    <Text style={styles.fieldIcon}>⇄ </Text>
                    Moneda de origen
                  </Text>
                  <TouchableOpacity
                    onPress={() => setBuscandoMoneda(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Ver todas las monedas disponibles"
                  >
                    <Text style={styles.verTodasMonedas}>
                      Todas ({Object.keys(estadoTasa.rates || {}).length})
                    </Text>
                  </TouchableOpacity>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.currencyChipsRow}
                >
                  {monedasRapidas.map((mon) => {
                    const seleccionada = formulario.moneda === mon.codigo;
                    return (
                      <TouchableOpacity
                        key={mon.codigo}
                        style={[
                          styles.currencyChip,
                          seleccionada && styles.currencyChipActive,
                        ]}
                        onPress={() => actualizarCampo("moneda", mon.codigo)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: seleccionada }}
                        accessibilityLabel={`Seleccionar moneda ${mon.codigo}`}
                      >
                        <Text
                          style={[
                            styles.currencyChipCode,
                            seleccionada && styles.currencyChipTextActive,
                          ]}
                        >
                          {mon.codigo}
                        </Text>
                        {mon.simbolo !== mon.codigo && (
                          <Text
                            style={[
                              styles.currencyChipSymbol,
                              seleccionada && styles.currencyChipTextActive,
                            ]}
                          >
                            {mon.simbolo}
                          </Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Costo en moneda de origen y Stock */}
              <View style={styles.fieldRow}>
                <View style={styles.halfField}>
                  <CampoFormulario
                    icono={monedaSeleccionadaInfo.simbolo}
                    etiqueta={`Costo (${formulario.moneda})`}
                    placeholder="0.00"
                    value={formulario.costo}
                    onChangeText={(value) => actualizarCampo("costo", value)}
                    error={errores.costo}
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={styles.halfField}>
                  <CampoFormulario
                    icono="#"
                    etiqueta="Stock"
                    placeholder="0"
                    value={formulario.stock}
                    onChangeText={(value) => actualizarCampo("stock", value)}
                    error={errores.stock}
                    keyboardType="number-pad"
                  />
                </View>
              </View>

              {/* Tarjeta de equivalente en USD, tasa, fecha y estado */}
              <View style={styles.conversionCard}>
                <View style={styles.conversionTopRow}>
                  <Text style={styles.conversionLabel}>Equivalente en USD</Text>
                  <View style={styles.conversionStatusGroup}>
                    <View
                      style={[
                        styles.statusBadge,
                        esEnLinea
                          ? styles.statusBadgeOnline
                          : styles.statusBadgeSaved,
                      ]}
                    >
                      {estadoTasa.actualizando ? (
                        <ActivityIndicator
                          size="small"
                          color={esEnLinea ? "#15803d" : "#b45309"}
                          style={styles.statusSpinner}
                        />
                      ) : (
                        <View
                          style={[
                            styles.statusDot,
                            esEnLinea
                              ? styles.statusDotOnline
                              : styles.statusDotSaved,
                          ]}
                        />
                      )}
                      <Text
                        style={[
                          styles.statusText,
                          esEnLinea
                            ? styles.statusTextOnline
                            : styles.statusTextSaved,
                        ]}
                      >
                        {esEnLinea
                          ? "En línea"
                          : estadoTasa.origen === "respaldo"
                          ? "Respaldo local"
                          : "Guardada"}
                      </Text>
                    </View>

                    <TouchableOpacity
                      onPress={handleActualizarTasasManual}
                      disabled={estadoTasa.actualizando}
                      style={styles.refreshRateButton}
                      accessibilityRole="button"
                      accessibilityLabel="Comprobar tasa de cambio; solo consulta si venció"
                    >
                      <Ionicons
                        name="refresh-outline"
                        size={15}
                        color="#1f6f5b"
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.usdRow}>
                  <Text
                    style={[
                      styles.usdAmountText,
                      !conversion.valido && styles.usdAmountMuted,
                    ]}
                  >
                    {conversion.equivalenteFormateado}
                  </Text>
                  <Text style={styles.priceSavedHint}>Se guarda en price</Text>
                </View>

                <View style={styles.conversionMetaBox}>
                  <View style={styles.conversionMetaRow}>
                    <Text style={styles.conversionMetaLabel}>Tasa usada:</Text>
                    <View style={styles.conversionMetaRight}>
                      <Text style={styles.conversionMetaValue}>
                        {conversion.tasaPrincipalTexto}
                      </Text>
                      {conversion.tasaInversaTexto ? (
                        <Text style={styles.conversionMetaSub}>
                          ({conversion.tasaInversaTexto})
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  <View style={styles.conversionMetaRow}>
                    <Text style={styles.conversionMetaLabel}>Fecha:</Text>
                    <Text style={styles.conversionMetaValue}>
                      {estadoTasa.fechaFormateada || "Cargando..."}
                    </Text>
                  </View>
                  {estadoTasa.error ? (
                    <Text style={styles.conversionError}>
                      No se pudo actualizar; se usan tasas locales. {estadoTasa.error}
                    </Text>
                  ) : null}
                  {estadoRed?.isConnected === false ||
                  estadoRed?.isInternetReachable === false ? (
                    <Text style={styles.conversionError}>
                      Sin conexión a Internet. Se usarán las tasas guardadas o el
                      respaldo local.
                    </Text>
                  ) : null}
                </View>
              </View>

              <CampoFormulario
                icono="◇"
                etiqueta="Categoría"
                placeholder="Ej. Alimentos"
                value={formulario.categoria}
                onChangeText={(value) => actualizarCampo("categoria", value)}
                error={errores.categoria}
              />

              <View style={styles.activeRow}>
                <View style={styles.activeTextContainer}>
                  <Text style={styles.activeIcon}>✓</Text>
                  <View>
                    <Text style={styles.activeTitle}>Producto activo</Text>
                    <Text style={styles.activeDescription}>
                      Visible en el portal de clientes y ventas
                    </Text>
                  </View>
                </View>
                <Switch
                  value={formulario.activo}
                  onValueChange={(value) => actualizarCampo("activo", value)}
                  trackColor={{ false: "#d7ddd8", true: "#a8d5c3" }}
                  thumbColor={formulario.activo ? "#1f6f5b" : "#f4f4f4"}
                  accessibilityLabel="Producto activo"
                />
              </View>

              {Object.keys(errores).some((campo) => errores[campo]) && (
                <Text style={styles.formErrorSummary}>
                  Revisa los campos marcados para guardar el producto.
                </Text>
              )}
              {errorGuardar ? (
                <Text
                  style={styles.formErrorSummary}
                  accessibilityRole="alert"
                >
                  {errorGuardar}
                </Text>
              ) : null}

              <TouchableOpacity
                style={[styles.saveButton, guardando && styles.saveButtonDisabled]}
                onPress={handleGuardar}
                disabled={guardando}
                accessibilityRole="button"
                accessibilityLabel="Guardar producto"
                activeOpacity={0.8}
              >
                <Text style={styles.saveButtonIcon}>✓</Text>
                <Text style={styles.saveButtonText}>
                  {guardando ? "Guardando..." : "Guardar producto en SQLite"}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {/* Enlace de atribución exigido por el proveedor */}
          <View style={styles.attributionFooter}>
            <Text style={styles.attributionPrefix}>Tasas por: </Text>
            <TouchableOpacity
              onPress={abrirEnlaceProveedor}
              accessibilityRole="link"
              accessibilityLabel={`${EXCHANGE_RATE_ATTRIBUTION_TEXT} (${EXCHANGE_RATE_PROVIDER_URL})`}
            >
              <Text style={styles.attributionLink}>
                {EXCHANGE_RATE_ATTRIBUTION_TEXT}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function CampoFormulario({ icono, etiqueta, error, ...inputProps }) {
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
  modalHeaderCopy: { flex: 1 },
  modalIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#dceee6",
    color: "#1f6f5b",
    fontSize: 22,
    lineHeight: 36,
    textAlign: "center",
    fontWeight: "700",
    marginRight: 11,
    overflow: "hidden",
  },
  modalTitle: { color: "#20352f", fontSize: 20, fontWeight: "800" },
  modalSubtitle: { color: "#748078", fontSize: 12, marginTop: 3 },
  closeButton: { padding: 3, marginLeft: 10 },
  closeButtonText: { color: "#748078", fontSize: 28, lineHeight: 28 },
  formContent: { padding: 20, paddingBottom: 18 },
  field: { marginBottom: 14, flex: 1 },
  fieldRow: { flexDirection: "row", gap: 10 },
  halfField: { flex: 1 },
  fieldLabel: {
    color: "#20352f",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 6,
  },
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
  currencySelectorBlock: {
    marginBottom: 14,
  },
  currencyHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  verTodasMonedas: {
    color: "#1f6f5b",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 6,
  },
  currencyChipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  currencyChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#d7ddd8",
  },
  currencyChipActive: {
    backgroundColor: "#1f6f5b",
    borderColor: "#1f6f5b",
  },
  currencyChipCode: {
    fontSize: 12,
    fontWeight: "800",
    color: "#20352f",
  },
  currencyChipSymbol: {
    fontSize: 11,
    fontWeight: "600",
    color: "#748078",
  },
  currencyChipTextActive: {
    color: "#fffdf8",
  },
  conversionCard: {
    backgroundColor: "#f3f7f4",
    borderWidth: 1,
    borderColor: "#cfe0d7",
    borderRadius: 12,
    padding: 13,
    marginBottom: 14,
  },
  conversionTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  conversionLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#335449",
  },
  conversionStatusGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusBadgeOnline: {
    backgroundColor: "#dcfce7",
  },
  statusBadgeSaved: {
    backgroundColor: "#fff1e8",
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 5,
  },
  statusDotOnline: {
    backgroundColor: "#15803d",
  },
  statusDotSaved: {
    backgroundColor: "#c2643d",
  },
  statusSpinner: {
    marginRight: 5,
    transform: [{ scale: 0.7 }],
  },
  statusText: {
    fontSize: 11,
    fontWeight: "800",
  },
  statusTextOnline: {
    color: "#15803d",
  },
  statusTextSaved: {
    color: "#c2643d",
  },
  refreshRateButton: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cfe0d7",
    alignItems: "center",
    justifyContent: "center",
  },
  usdRow: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  usdAmountText: {
    fontSize: 22,
    fontWeight: "800",
    color: "#1f6f5b",
  },
  usdAmountMuted: {
    color: "#748078",
  },
  priceSavedHint: {
    fontSize: 11,
    color: "#64748b",
    fontWeight: "600",
  },
  conversionMetaBox: {
    borderTopWidth: 1,
    borderTopColor: "#dbe7e0",
    paddingTop: 8,
    gap: 4,
  },
  conversionMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  conversionMetaLabel: {
    fontSize: 11,
    color: "#64748b",
    fontWeight: "600",
  },
  conversionMetaRight: {
    alignItems: "flex-end",
  },
  conversionMetaValue: {
    fontSize: 11,
    color: "#20352f",
    fontWeight: "700",
  },
  conversionMetaSub: {
    fontSize: 10,
    color: "#64748b",
    marginTop: 1,
  },
  conversionError: {
    fontSize: 10,
    color: "#9a3412",
    marginTop: 2,
  },
  pickerContainer: {
    minHeight: 220,
    maxHeight: 380,
    flexShrink: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  searchCurrencyInput: {
    borderWidth: 1,
    borderColor: "#d7ddd8",
    borderRadius: 9,
    backgroundColor: "#ffffff",
    color: "#20352f",
    fontSize: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  currencyListContent: {
    paddingBottom: 16,
  },
  currencyRowItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: "#e5e8df",
    backgroundColor: "#ffffff",
    marginBottom: 8,
  },
  currencyRowItemActive: {
    borderColor: "#1f6f5b",
    backgroundColor: "#f0f9f5",
  },
  currencyRowCode: {
    fontSize: 13,
    fontWeight: "700",
    color: "#20352f",
  },
  currencyRowTextActive: {
    color: "#1f6f5b",
  },
  currencyRowRate: {
    fontSize: 11,
    color: "#748078",
    marginTop: 2,
  },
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
    overflow: "hidden",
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
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonIcon: {
    color: "#fffdf5",
    fontSize: 16,
    fontWeight: "800",
    marginRight: 7,
  },
  saveButtonText: { color: "#fffdf5", fontSize: 14, fontWeight: "800" },
  attributionFooter: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#e5e8df",
    backgroundColor: "#f8faf8",
    paddingVertical: 10,
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === "ios" ? 22 : 12,
  },
  attributionPrefix: {
    fontSize: 11,
    color: "#748078",
  },
  attributionLink: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1f6f5b",
    textDecorationLine: "underline",
  },
});
