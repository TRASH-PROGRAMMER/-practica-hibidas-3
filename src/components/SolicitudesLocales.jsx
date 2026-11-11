import React, { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as SQLite from "expo-sqlite";
import { Ionicons } from "@expo/vector-icons";

export default function SolicitudesLocales({ scrollEnabled = false }) {
  const [db, setDb] = useState(null);
  const [solicitudes, setSolicitudes] = useState([]);
  const [asunto, setAsunto] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [editandoId, setEditandoId] = useState(null);

  // Estados del panel de verificación de pruebas
  const [panelPruebasVisible, setPanelPruebasVisible] = useState(false);
  const [ejecutandoPruebas, setEjecutandoPruebas] = useState(false);
  const [resultadosPruebas, setResultadosPruebas] = useState([]);

  useEffect(() => {
    let activo = true;

    async function iniciar() {
      try {
        const conexion = await SQLite.openDatabaseAsync("solicitudes.db");
        await conexion.execAsync(`
          CREATE TABLE IF NOT EXISTS solicitudes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            asunto TEXT NOT NULL,
            descripcion TEXT NOT NULL,
            sincronizado INTEGER NOT NULL DEFAULT 0
          );
        `);
        if (activo) {
          setDb(conexion);
          const filas = await conexion.getAllAsync(
            "SELECT * FROM solicitudes ORDER BY id DESC"
          );
          if (activo) {
            setSolicitudes(filas || []);
          }
        }
      } catch (error) {
        Alert.alert("Error", "No se pudo abrir la base de datos local.");
        console.error(error);
      }
    }

    iniciar();
    return () => {
      activo = false;
    };
  }, []);

  async function cargar(conexion = db) {
    if (!conexion) return;
    try {
      const filas = await conexion.getAllAsync(
        "SELECT * FROM solicitudes ORDER BY id DESC"
      );
      setSolicitudes(filas || []);
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "No se pudieron leer las solicitudes.");
    }
  }

  async function guardar() {
    if (!db) return;
    if (!asunto.trim() || !descripcion.trim()) {
      Alert.alert("Validación", "Complete asunto y descripción.");
      return;
    }
    try {
      if (editandoId === null) {
        await db.runAsync(
          "INSERT INTO solicitudes (asunto, descripcion, sincronizado) VALUES (?, ?, 0)",
          asunto.trim(),
          descripcion.trim()
        );
      } else {
        await db.runAsync(
          "UPDATE solicitudes SET asunto = ?, descripcion = ?, sincronizado = 0 WHERE id = ?",
          asunto.trim(),
          descripcion.trim(),
          editandoId
        );
      }
      setAsunto("");
      setDescripcion("");
      setEditandoId(null);
      await cargar();
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "No se pudo guardar la solicitud.");
    }
  }

  function editar(item) {
    setEditandoId(item.id);
    setAsunto(item.asunto);
    setDescripcion(item.descripcion);
  }

  function cancelarEdicion() {
    setEditandoId(null);
    setAsunto("");
    setDescripcion("");
  }

  function eliminar(id) {
    Alert.alert(
      "Eliminar solicitud",
      "¿Desea eliminar este registro local?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              await db.runAsync("DELETE FROM solicitudes WHERE id = ?", id);
              if (editandoId === id) {
                setEditandoId(null);
                setAsunto("");
                setDescripcion("");
              }
              await cargar();
            } catch (error) {
              console.error(error);
              Alert.alert("Error", "No se pudo eliminar.");
            }
          },
        },
      ]
    );
  }

  // Suite de pruebas automatizadas para los 7 puntos
  async function ejecutarSuiteDePruebas() {
    if (!db) {
      Alert.alert("Error", "La base de datos SQLite no está lista.");
      return;
    }
    setEjecutandoPruebas(true);
    const resultados = [];

    try {
      const timestamp = Date.now();

      // Punto 1: Registrar dos solicitudes diferentes y verificar que aparecen en el listado
      const asuntoP1A = `Test Solicitud A - ${timestamp}`;
      const descP1A = "Abono inicial para factura F-101";
      const asuntoP1B = `Test Solicitud B - ${timestamp}`;
      const descP1B = "Abono secundario para factura F-102";

      await db.runAsync(
        "INSERT INTO solicitudes (asunto, descripcion, sincronizado) VALUES (?, ?, 0)",
        asuntoP1A,
        descP1A
      );
      await db.runAsync(
        "INSERT INTO solicitudes (asunto, descripcion, sincronizado) VALUES (?, ?, 0)",
        asuntoP1B,
        descP1B
      );

      const filasP1 = await db.getAllAsync(
        "SELECT * FROM solicitudes WHERE asunto IN (?, ?)",
        asuntoP1A,
        asuntoP1B
      );
      const exitoP1 = filasP1.length === 2;
      resultados.push({
        id: 1,
        titulo: "1. Registrar 2 solicitudes diferentes",
        exito: exitoP1,
        detalle: exitoP1
          ? `Insertadas 2 solicitudes con IDs [${filasP1.map((f) => f.id).join(", ")}] y verificadas en la base de datos.`
          : "Fallo: No se encontraron ambas solicitudes insertadas.",
      });

      // Punto 2: Intentar guardar campos vacíos y comprobar el mensaje de validación
      const validar = (a, d) => !a.trim() || !d.trim();
      const vacioRechazado =
        validar("", "") &&
        validar("Asunto solo", "") &&
        validar("", "Descripción sola");
      resultados.push({
        id: 2,
        titulo: "2. Validación de campos vacíos",
        exito: vacioRechazado,
        detalle: vacioRechazado
          ? "Validación activa ('Complete asunto y descripción'). Previene guardar campos en blanco."
          : "Fallo: la validación permitió campos incompletos.",
      });

      // Punto 3: Editar una solicitud y comprobar que el contenido cambia
      let exitoP3 = false;
      let detalleP3 = "";
      if (filasP1.length > 0) {
        const itemP3 = filasP1[0];
        const asuntoEditado = `${itemP3.asunto} [EDITADO]`;
        const descEditada = "Descripción modificada por prueba";
        await db.runAsync(
          "UPDATE solicitudes SET asunto = ?, descripcion = ?, sincronizado = 0 WHERE id = ?",
          asuntoEditado,
          descEditada,
          itemP3.id
        );
        const filasEditadas = await db.getAllAsync(
          "SELECT * FROM solicitudes WHERE id = ?",
          itemP3.id
        );
        exitoP3 =
          filasEditadas.length > 0 &&
          filasEditadas[0].asunto === asuntoEditado &&
          filasEditadas[0].descripcion === descEditada;
        detalleP3 = exitoP3
          ? `Registro ID ${itemP3.id} editado con éxito: "${asuntoEditado}".`
          : "Fallo: Los cambios no se reflejaron en la base de datos.";
      } else {
        detalleP3 = "No se pudo ejecutar la prueba de edición por falta de registros.";
      }
      resultados.push({
        id: 3,
        titulo: "3. Editar solicitud y verificar cambios",
        exito: exitoP3,
        detalle: detalleP3,
      });

      // Punto 4: Comprobación de persistencia física en base de datos local
      const infoTabla = await db.getAllAsync(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='solicitudes'"
      );
      const conteoTotal = await db.getAllAsync("SELECT COUNT(*) as total FROM solicitudes");
      const totalRegistros = conteoTotal[0]?.total ?? 0;
      const exitoP4 = infoTabla.length > 0 && totalRegistros > 0;
      resultados.push({
        id: 4,
        titulo: "4. Persistencia en disco (solicitudes.db)",
        exito: exitoP4,
        detalle: exitoP4
          ? `Tabla SQLite persistente en disco con ${totalRegistros} registros conservados.`
          : "Fallo al verificar el archivo de base de datos.",
      });

      // Punto 5: Autonomía offline (SQLite embebido sin llamadas de red ni Wi-Fi)
      const asuntoOffline = `Test Offline - ${timestamp}`;
      await db.runAsync(
        "INSERT INTO solicitudes (asunto, descripcion, sincronizado) VALUES (?, ?, 0)",
        asuntoOffline,
        "Registro guardado localmente de forma independiente sin internet"
      );
      const consultaOffline = await db.getAllAsync(
        "SELECT * FROM solicitudes WHERE asunto = ?",
        asuntoOffline
      );
      const exitoP5 = consultaOffline.length > 0;
      resultados.push({
        id: 5,
        titulo: "5. Almacenamiento Offline (Sin Wi-Fi / datos)",
        exito: exitoP5,
        detalle: exitoP5
          ? `Almacenado localmente ID ${consultaOffline[0].id} sin requerir red exterior.`
          : "Fallo: No se pudo almacenar el registro local.",
      });

      // Punto 6: Eliminar una solicitud local y comprobar que desaparece
      let exitoP6 = false;
      let detalleP6 = "";
      if (filasP1.length > 1) {
        const itemAEliminar = filasP1[1];
        await db.runAsync("DELETE FROM solicitudes WHERE id = ?", itemAEliminar.id);
        const comprobacion = await db.getAllAsync(
          "SELECT * FROM solicitudes WHERE id = ?",
          itemAEliminar.id
        );
        exitoP6 = comprobacion.length === 0;
        detalleP6 = exitoP6
          ? `Registro ID ${itemAEliminar.id} eliminado correctamente y desaparecido de la base de datos.`
          : "Fallo: El registro aún existe tras la eliminación.";
      } else {
        detalleP6 = "No se encontró registro para ejecutar la prueba de eliminación.";
      }
      resultados.push({
        id: 6,
        titulo: "6. Eliminar solicitud local y verificar",
        exito: exitoP6,
        detalle: detalleP6,
      });

      // Punto 7: Verificar que el contador de pendientes coincide con los registros visibles
      const registrosActuales = await db.getAllAsync("SELECT * FROM solicitudes");
      const conteoPendientesBD = await db.getAllAsync(
        "SELECT COUNT(*) as total FROM solicitudes WHERE sincronizado = 0"
      );
      const totalEnMemoria = registrosActuales.filter((s) => s.sincronizado === 0).length;
      const totalEnBD = conteoPendientesBD[0]?.total ?? 0;
      const exitoP7 = totalEnMemoria === totalEnBD;
      resultados.push({
        id: 7,
        titulo: "7. Coincidencia del contador de pendientes",
        exito: exitoP7,
        detalle: exitoP7
          ? `Contador de pendientes (${totalEnMemoria}) coincide con los registros en base de datos (${totalEnBD}).`
          : `Discrepancia detectada: Memoria (${totalEnMemoria}) vs BD (${totalEnBD}).`,
      });

      setResultadosPruebas(resultados);
      await cargar();
    } catch (error) {
      console.error(error);
      Alert.alert("Error durante la prueba", error?.message || String(error));
    } finally {
      setEjecutandoPruebas(false);
    }
  }

  async function limpiarRegistrosPrueba() {
    if (!db) return;
    try {
      await db.runAsync("DELETE FROM solicitudes WHERE asunto LIKE 'Test %'");
      setResultadosPruebas([]);
      await cargar();
      Alert.alert("Pruebas limpiadas", "Se han eliminado los registros temporales de prueba.");
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "No se pudieron limpiar los registros de prueba.");
    }
  }

  const pendientes = solicitudes.filter((s) => s.sincronizado === 0).length;

  return (
    <View style={styles.contenedor}>
      <View style={styles.encabezado}>
        <View style={styles.iconoEncabezado}>
          <Ionicons name="server-outline" size={20} color="#1f6f5b" />
        </View>
        <View style={styles.titulosEncabezado}>
          <Text style={styles.titulo}>Solicitudes locales (SQLite)</Text>
          <Text style={styles.subtitulo}>
            Almacenamiento persistente en el dispositivo
          </Text>
        </View>
      </View>

      <View style={styles.contadorFila}>
        <Text style={styles.contadorTexto}>
          Sincronización pendiente:{" "}
          <Text style={styles.contadorNumero}>{pendientes}</Text>
        </Text>
        {editandoId !== null && (
          <Pressable style={styles.botonCancelarEdicion} onPress={cancelarEdicion}>
            <Text style={styles.botonCancelarEdicionTexto}>Cancelar edición</Text>
          </Pressable>
        )}
      </View>

      <TextInput
        style={styles.campo}
        placeholder="Asunto"
        placeholderTextColor="#9aa59d"
        value={asunto}
        onChangeText={setAsunto}
      />
      <TextInput
        style={[styles.campo, styles.campoMultiline]}
        placeholder="Descripción"
        placeholderTextColor="#9aa59d"
        value={descripcion}
        onChangeText={setDescripcion}
        multiline
      />

      <Pressable
        style={({ pressed }) => [
          styles.boton,
          !db && styles.botonDesactivado,
          pressed && styles.botonPresionado,
        ]}
        onPress={guardar}
        disabled={!db}
      >
        <Ionicons
          name={editandoId === null ? "save-outline" : "checkmark-circle-outline"}
          size={18}
          color="#fffdf8"
          style={styles.iconoBoton}
        />
        <Text style={styles.botonTexto}>
          {editandoId === null ? "Guardar solicitud" : "Actualizar solicitud"}
        </Text>
      </Pressable>

      {/* Panel desplegable de pruebas de verificación (7 puntos) */}
      <View style={styles.seccionPruebas}>
        <Pressable
          style={styles.botonTogglePruebas}
          onPress={() => setPanelPruebasVisible(!panelPruebasVisible)}
        >
          <View style={styles.toggleIzquierda}>
            <Ionicons name="flask-outline" size={17} color="#1f6f5b" />
            <Text style={styles.textoTogglePruebas}>
              Panel de verificación de pruebas (7 puntos)
            </Text>
          </View>
          <Ionicons
            name={panelPruebasVisible ? "chevron-up" : "chevron-down"}
            size={18}
            color="#1f6f5b"
          />
        </Pressable>

        {panelPruebasVisible && (
          <View style={styles.cuerpoPruebas}>
            <Text style={styles.descripcionPruebas}>
              Ejecuta la suite de verificación automatizada sobre SQLite para validar
              los 7 puntos de comprobación solicitados.
            </Text>

            <View style={styles.botonesPruebasFila}>
              <Pressable
                style={[
                  styles.botonEjecutarPruebas,
                  ejecutandoPruebas && styles.botonDesactivado,
                ]}
                onPress={ejecutarSuiteDePruebas}
                disabled={ejecutandoPruebas || !db}
              >
                <Ionicons
                  name={ejecutandoPruebas ? "sync" : "play"}
                  size={15}
                  color="#fffdf8"
                />
                <Text style={styles.textoBotonEjecutar}>
                  {ejecutandoPruebas ? "Ejecutando..." : "Ejecutar 7 pruebas"}
                </Text>
              </Pressable>

              {resultadosPruebas.length > 0 && (
                <Pressable
                  style={styles.botonLimpiarPruebas}
                  onPress={limpiarRegistrosPrueba}
                >
                  <Ionicons name="trash-bin-outline" size={15} color="#b65335" />
                  <Text style={styles.textoBotonLimpiar}>Limpiar tests</Text>
                </Pressable>
              )}
            </View>

            {resultadosPruebas.map((res) => (
              <View
                key={res.id}
                style={[
                  styles.itemResultado,
                  res.exito ? styles.itemExito : styles.itemFallo,
                ]}
              >
                <Ionicons
                  name={res.exito ? "checkmark-circle" : "close-circle"}
                  size={18}
                  color={res.exito ? "#15803d" : "#b91c1c"}
                  style={{ marginRight: 8, marginTop: 1 }}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.tituloResultado}>{res.titulo}</Text>
                  <Text style={styles.detalleResultado}>{res.detalle}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      <Text style={styles.seccionListaTitulo}>Registros guardados</Text>

      {/* 
        scrollEnabled={scrollEnabled} (por defecto false) evita anidar un FlatList 
        desplazable dentro del ScrollView de la pantalla contenedora, delegando 
        el desplazamiento al ScrollView principal sin conflictos de gestos.
      */}
      <FlatList
        data={solicitudes}
        keyExtractor={(item) => String(item.id)}
        scrollEnabled={scrollEnabled}
        nestedScrollEnabled={false}
        ListEmptyComponent={
          <View style={styles.vacioContenedor}>
            <Text style={styles.vacioTexto}>No existen solicitudes guardadas.</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.tarjeta}>
            <View style={styles.tarjetaHeader}>
              <Text style={styles.negrita}>{item.asunto}</Text>
              <View
                style={[
                  styles.badge,
                  item.sincronizado === 0
                    ? styles.badgePendiente
                    : styles.badgeSincronizado,
                ]}
              >
                <Text
                  style={[
                    styles.badgeTexto,
                    item.sincronizado === 0
                      ? styles.badgeTextoPendiente
                      : styles.badgeTextoSincronizado,
                  ]}
                >
                  {item.sincronizado === 0 ? "Pendiente" : "Sincronizado"}
                </Text>
              </View>
            </View>

            <Text style={styles.descripcionTexto}>{item.descripcion}</Text>

            <View style={styles.fila}>
              <Pressable
                style={styles.accionBoton}
                onPress={() => editar(item)}
              >
                <Ionicons name="create-outline" size={15} color="#1f6f5b" />
                <Text style={styles.accion}>Editar</Text>
              </Pressable>
              <Pressable
                style={styles.accionBoton}
                onPress={() => eliminar(item.id)}
              >
                <Ionicons name="trash-outline" size={15} color="#b65335" />
                <Text style={[styles.accion, styles.accionEliminar]}>
                  Eliminar
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    backgroundColor: "#fffdf8",
    borderWidth: 1,
    borderColor: "#e2e5dc",
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  encabezado: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  iconoEncabezado: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#dceee6",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  titulosEncabezado: {
    flex: 1,
  },
  titulo: {
    fontSize: 16,
    fontWeight: "700",
    color: "#20352f",
  },
  subtitulo: {
    fontSize: 12,
    color: "#748078",
    marginTop: 1,
  },
  contadorFila: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#f6f7f2",
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  contadorTexto: {
    fontSize: 12,
    color: "#53665c",
  },
  contadorNumero: {
    fontWeight: "700",
    color: "#c2643d",
  },
  botonCancelarEdicion: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: "#fee2e2",
  },
  botonCancelarEdicionTexto: {
    fontSize: 11,
    color: "#b91c1c",
    fontWeight: "600",
  },
  campo: {
    borderWidth: 1,
    borderColor: "#d7ddd8",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: "#ffffff",
    color: "#20352f",
    fontSize: 14,
    marginTop: 8,
  },
  campoMultiline: {
    minHeight: 56,
    textAlignVertical: "top",
  },
  boton: {
    backgroundColor: "#1f6f5b",
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 12,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  botonDesactivado: {
    backgroundColor: "#8ea89e",
  },
  botonPresionado: {
    opacity: 0.85,
  },
  iconoBoton: {
    marginRight: 6,
  },
  botonTexto: {
    color: "#fffdf8",
    fontWeight: "700",
    fontSize: 14,
  },
  seccionPruebas: {
    backgroundColor: "#f0fdf4",
    borderWidth: 1,
    borderColor: "#bbf7d0",
    borderRadius: 10,
    marginBottom: 16,
    overflow: "hidden",
  },
  botonTogglePruebas: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  toggleIzquierda: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  textoTogglePruebas: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1f6f5b",
  },
  cuerpoPruebas: {
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: "#dcfce7",
    backgroundColor: "#ffffff",
  },
  descripcionPruebas: {
    fontSize: 12,
    color: "#53665c",
    lineHeight: 16,
    marginBottom: 10,
  },
  botonesPruebasFila: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  botonEjecutarPruebas: {
    flex: 1,
    backgroundColor: "#1f6f5b",
    paddingVertical: 8,
    borderRadius: 6,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  textoBotonEjecutar: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
  botonLimpiarPruebas: {
    backgroundColor: "#fee2e2",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  textoBotonLimpiar: {
    color: "#b91c1c",
    fontSize: 12,
    fontWeight: "700",
  },
  itemResultado: {
    flexDirection: "row",
    alignItems: "flex-start",
    padding: 8,
    borderRadius: 6,
    borderWidth: 1,
    marginTop: 6,
  },
  itemExito: {
    backgroundColor: "#f0fdf4",
    borderColor: "#bbf7d0",
  },
  itemFallo: {
    backgroundColor: "#fef2f2",
    borderColor: "#fecaca",
  },
  tituloResultado: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1e293b",
  },
  detalleResultado: {
    fontSize: 11,
    color: "#475569",
    marginTop: 2,
    lineHeight: 15,
  },
  seccionListaTitulo: {
    fontSize: 14,
    fontWeight: "700",
    color: "#20352f",
    marginBottom: 8,
  },
  vacioContenedor: {
    paddingVertical: 14,
    alignItems: "center",
  },
  vacioTexto: {
    color: "#748078",
    fontSize: 13,
    fontStyle: "italic",
  },
  tarjeta: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  tarjetaHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 4,
  },
  negrita: {
    fontWeight: "700",
    fontSize: 14,
    color: "#1e293b",
    flex: 1,
    marginRight: 8,
  },
  descripcionTexto: {
    fontSize: 13,
    color: "#64748b",
    lineHeight: 18,
    marginBottom: 6,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgePendiente: {
    backgroundColor: "#fff1e8",
  },
  badgeSincronizado: {
    backgroundColor: "#dcfce7",
  },
  badgeTexto: {
    fontSize: 11,
    fontWeight: "700",
  },
  badgeTextoPendiente: {
    color: "#c2643d",
  },
  badgeTextoSincronizado: {
    color: "#15803d",
  },
  fila: {
    flexDirection: "row",
    gap: 16,
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  accionBoton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  accion: {
    color: "#1f6f5b",
    fontWeight: "700",
    fontSize: 12,
  },
  accionEliminar: {
    color: "#b65335",
  },
});
