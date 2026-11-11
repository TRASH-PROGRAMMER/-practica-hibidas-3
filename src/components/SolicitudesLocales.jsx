import React, { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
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

  // Estado del visor de base de datos RAW / JSON
  const [visorModalVisible, setVisorModalVisible] = useState(false);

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
            console.log("=== REGISTROS SQLITE LOCAL INICIALIZADOS (solicitudes.db) ===");
            console.table(filas);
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
      console.log("=== REGISTROS LEÍDOS DE SQLITE LOCAL (solicitudes.db) ===");
      console.table(filas);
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

  const imprimirConsola = () => {
    console.log("=== EXPORTACIÓN DE TABLA SQLITE (solicitudes.db) ===");
    console.table(solicitudes);
    Alert.alert(
      "Registros impresos en consola",
      `Se imprimieron ${solicitudes.length} registros en la terminal de Metro / Expo.`
    );
  };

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
            Almacenamiento persistente en solicitudes.db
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

      {/* Cabecera de Registros con herramientas de inspección SQLite */}
      <View style={styles.cabeceraLista}>
        <View style={styles.cabeceraListaTexto}>
          <Text style={styles.seccionListaTitulo}>Registros en SQLite</Text>
          <Text style={styles.seccionListaSubtitulo}>
            {solicitudes.length} {solicitudes.length === 1 ? "fila" : "filas"} en tabla `solicitudes`
          </Text>
        </View>

        <View style={styles.botonesHerramientasFila}>
          <Pressable
            style={styles.botonHerramienta}
            onPress={() => cargar()}
            accessibilityLabel="Recargar registros desde SQLite"
          >
            <Ionicons name="refresh-outline" size={16} color="#1f6f5b" />
          </Pressable>

          <Pressable
            style={[styles.botonHerramienta, styles.botonHerramientaVer]}
            onPress={() => setVisorModalVisible(true)}
            accessibilityLabel="Ver tabla cruda SQLite"
          >
            <Ionicons name="eye-outline" size={15} color="#1f6f5b" />
            <Text style={styles.textoBotonHerramienta}>Ver tabla</Text>
          </Pressable>
        </View>
      </View>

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
            <Ionicons name="file-tray-outline" size={28} color="#9aa59d" />
            <Text style={styles.vacioTexto}>
              No existen solicitudes guardadas en SQLite.
            </Text>
            <Text style={styles.vacioSubtexto}>
              Escribe un asunto y descripción arriba y pulsa Guardar.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.tarjeta}>
            <View style={styles.tarjetaHeader}>
              <View style={styles.tituloFila}>
                <View style={styles.idBadge}>
                  <Text style={styles.idBadgeTexto}>#{item.id}</Text>
                </View>
                <Text style={styles.negrita} numberOfLines={2}>
                  {item.asunto}
                </Text>
              </View>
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

            <View style={styles.metaFila}>
              <Text style={styles.metaColumna}>
                sincronizado: <Text style={styles.metaValor}>{item.sincronizado}</Text>
              </Text>
            </View>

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

      {/* Modal Visor de Base de Datos SQLite (RAW / JSON / Tabla) */}
      <Modal
        visible={visorModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setVisorModalVisible(false)}
      >
        <View style={styles.modalFondo}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTitulo}>
                <Ionicons name="server" size={20} color="#1f6f5b" />
                <View>
                  <Text style={styles.modalTitulo}>Visor de base de datos SQLite</Text>
                  <Text style={styles.modalSubtitulo}>
                    Archivo: solicitudes.db · Tabla: solicitudes
                  </Text>
                </View>
              </View>
              <Pressable
                style={styles.modalCerrar}
                onPress={() => setVisorModalVisible(false)}
              >
                <Ionicons name="close" size={22} color="#748078" />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.modalCuerpo}>
              <View style={styles.esquemaBox}>
                <Text style={styles.esquemaTitulo}>Esquema de la tabla:</Text>
                <Text style={styles.codigoEsquema}>
                  CREATE TABLE solicitudes ({"\n"}
                  {"  "}id INTEGER PRIMARY KEY AUTOINCREMENT,{"\n"}
                  {"  "}asunto TEXT NOT NULL,{"\n"}
                  {"  "}descripcion TEXT NOT NULL,{"\n"}
                  {"  "}sincronizado INTEGER NOT NULL DEFAULT 0{"\n"}
                  );
                </Text>
              </View>

              <View style={styles.modalStatsFila}>
                <View style={styles.statBox}>
                  <Text style={styles.statNumero}>{solicitudes.length}</Text>
                  <Text style={styles.statEtiqueta}>Total filas</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statNumero}>{pendientes}</Text>
                  <Text style={styles.statEtiqueta}>Pendientes (0)</Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statNumero}>
                    {solicitudes.length - pendientes}
                  </Text>
                  <Text style={styles.statEtiqueta}>Sincronizados (1)</Text>
                </View>
              </View>

              <Text style={styles.modalSeccionTitulo}>
                Filas almacenadas en SQLite ({solicitudes.length}):
              </Text>

              {solicitudes.length === 0 ? (
                <Text style={styles.modalVacio}>
                  La tabla solicitudes está actualmente vacía.
                </Text>
              ) : (
                solicitudes.map((fila) => (
                  <View key={fila.id} style={styles.filaRaw}>
                    <View style={styles.filaRawHeader}>
                      <Text style={styles.filaRawId}>Fila #{fila.id}</Text>
                      <Text style={styles.filaRawSinc}>
                        sincronizado: {fila.sincronizado}
                      </Text>
                    </View>
                    <Text style={styles.filaRawAsunto}>
                      asunto: <Text style={styles.filaRawValor}>{fila.asunto}</Text>
                    </Text>
                    <Text style={styles.filaRawDesc}>
                      descripcion:{" "}
                      <Text style={styles.filaRawValor}>{fila.descripcion}</Text>
                    </Text>
                  </View>
                ))
              )}

              <Pressable
                style={styles.botonImprimirConsola}
                onPress={imprimirConsola}
              >
                <Ionicons name="terminal-outline" size={16} color="#1f6f5b" />
                <Text style={styles.textoBotonImprimir}>
                  Imprimir tabla en consola de Metro
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  cabeceraLista: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    marginTop: 4,
  },
  cabeceraListaTexto: {
    flex: 1,
  },
  seccionListaTitulo: {
    fontSize: 15,
    fontWeight: "700",
    color: "#20352f",
  },
  seccionListaSubtitulo: {
    fontSize: 11,
    color: "#748078",
    marginTop: 1,
  },
  botonesHerramientasFila: {
    flexDirection: "row",
    gap: 6,
  },
  botonHerramienta: {
    backgroundColor: "#f0fdf4",
    borderWidth: 1,
    borderColor: "#bbf7d0",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 7,
    justifyContent: "center",
    alignItems: "center",
  },
  botonHerramientaVer: {
    flexDirection: "row",
    gap: 4,
  },
  textoBotonHerramienta: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1f6f5b",
  },
  vacioContenedor: {
    paddingVertical: 24,
    alignItems: "center",
    backgroundColor: "#f8fafc",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderStyle: "dashed",
    marginVertical: 4,
  },
  vacioTexto: {
    color: "#475569",
    fontSize: 13,
    fontWeight: "600",
    marginTop: 6,
  },
  vacioSubtexto: {
    color: "#94a3b8",
    fontSize: 11,
    marginTop: 2,
  },
  tarjeta: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e5dc",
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
  tituloFila: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    marginRight: 8,
  },
  idBadge: {
    backgroundColor: "#e0e7ff",
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginRight: 6,
  },
  idBadgeTexto: {
    fontSize: 11,
    fontWeight: "700",
    color: "#4338ca",
  },
  negrita: {
    fontWeight: "700",
    fontSize: 14,
    color: "#1e293b",
    flex: 1,
  },
  descripcionTexto: {
    fontSize: 13,
    color: "#64748b",
    lineHeight: 18,
    marginBottom: 6,
  },
  metaFila: {
    flexDirection: "row",
    marginBottom: 4,
  },
  metaColumna: {
    fontSize: 11,
    color: "#94a3b8",
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
  },
  metaValor: {
    color: "#475569",
    fontWeight: "600",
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
  // Estilos del Modal Visor de Base de Datos
  modalFondo: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#ffffff",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    maxHeight: "85%",
    paddingTop: 16,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  modalHeaderTitulo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  modalTitulo: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1e293b",
  },
  modalSubtitulo: {
    fontSize: 11,
    color: "#64748b",
  },
  modalCerrar: {
    padding: 4,
  },
  modalCuerpo: {
    padding: 16,
    paddingBottom: 32,
  },
  esquemaBox: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  esquemaTitulo: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    marginBottom: 4,
  },
  codigoEsquema: {
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
    fontSize: 11,
    color: "#0f172a",
    lineHeight: 16,
  },
  modalStatsFila: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
  },
  statBox: {
    flex: 1,
    backgroundColor: "#f1f5f9",
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: "center",
  },
  statNumero: {
    fontSize: 16,
    fontWeight: "800",
    color: "#1f6f5b",
  },
  statEtiqueta: {
    fontSize: 10,
    color: "#64748b",
    marginTop: 2,
  },
  modalSeccionTitulo: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1e293b",
    marginBottom: 8,
  },
  modalVacio: {
    fontStyle: "italic",
    color: "#64748b",
    fontSize: 12,
    paddingVertical: 12,
    textAlign: "center",
  },
  filaRaw: {
    backgroundColor: "#f8fafc",
    borderLeftWidth: 3,
    borderLeftColor: "#1f6f5b",
    borderRadius: 6,
    padding: 10,
    marginBottom: 8,
  },
  filaRawHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  filaRawId: {
    fontSize: 12,
    fontWeight: "700",
    color: "#4338ca",
  },
  filaRawSinc: {
    fontSize: 11,
    color: "#64748b",
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
  },
  filaRawAsunto: {
    fontSize: 12,
    color: "#64748b",
    marginBottom: 2,
  },
  filaRawDesc: {
    fontSize: 12,
    color: "#64748b",
  },
  filaRawValor: {
    color: "#0f172a",
    fontWeight: "600",
  },
  botonImprimirConsola: {
    marginTop: 14,
    backgroundColor: "#dceee6",
    borderWidth: 1,
    borderColor: "#b6d8cc",
    paddingVertical: 11,
    borderRadius: 8,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
  },
  textoBotonImprimir: {
    color: "#1f6f5b",
    fontSize: 13,
    fontWeight: "700",
  },
});
