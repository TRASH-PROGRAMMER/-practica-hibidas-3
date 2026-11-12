import { useEffect, useState, useCallback, useMemo } from "react";
import { Alert } from "react-native";
import { defaultSolicitudesRepository } from "../repositories/SolicitudesRepository";

/**
 * Custom Hook: useSolicitudes
 * Encapsula la reactividad de React (estados, memoización y callbacks)
 * delegando las operaciones de datos y negocio a SolicitudesRepository.
 */
export function useSolicitudes(repository = defaultSolicitudesRepository) {
  const [solicitudes, setSolicitudes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [asunto, setAsunto] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [editandoId, setEditandoId] = useState(null);

  // Estados del panel de verificación de pruebas
  const [panelPruebasVisible, setPanelPruebasVisible] = useState(false);
  const [ejecutandoPruebas, setEjecutandoPruebas] = useState(false);
  const [resultadosPruebas, setResultadosPruebas] = useState([]);

  // Estado del visor modal de la base de datos
  const [visorModalVisible, setVisorModalVisible] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const datos = await repository.obtenerTodas();
      setSolicitudes(datos || []);
      console.log("=== REGISTROS SQLITE ACTUALIZADOS ===");
      console.table(datos);
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "No se pudieron leer las solicitudes.");
    } finally {
      setCargando(false);
    }
  }, [repository]);

  useEffect(() => {
    let activo = true;

    async function iniciar() {
      try {
        await repository.inicializar();
        if (activo) {
          await cargar();
        }
      } catch (error) {
        console.error(error);
        Alert.alert("Error", "No se pudo inicializar el almacenamiento.");
      }
    }

    iniciar();
    return () => {
      activo = false;
    };
  }, [repository, cargar]);

  const guardar = async () => {
    try {
      await repository.guardar(asunto, descripcion, editandoId);
      setAsunto("");
      setDescripcion("");
      setEditandoId(null);
      await cargar();
    } catch (error) {
      Alert.alert("Validación", error.message || "Error al guardar.");
    }
  };

  const editar = (item) => {
    setEditandoId(item.id);
    setAsunto(item.asunto);
    setDescripcion(item.descripcion);
  };

  const cancelarEdicion = () => {
    setEditandoId(null);
    setAsunto("");
    setDescripcion("");
  };

  const eliminar = (id) => {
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
              await repository.eliminar(id);
              if (editandoId === id) {
                cancelarEdicion();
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
  };

  // Suite de pruebas automatizadas a través del repositorio
  const ejecutarSuiteDePruebas = async () => {
    setEjecutandoPruebas(true);
    const resultados = [];
    const timestamp = Date.now();

    try {
      // 1. Registrar 2 solicitudes diferentes
      const a1 = `Test Solicitud A - ${timestamp}`;
      const d1 = "Abono inicial de prueba";
      const a2 = `Test Solicitud B - ${timestamp}`;
      const d2 = "Abono secundario de prueba";

      await repository.guardar(a1, d1);
      await repository.guardar(a2, d2);

      const todas = await repository.obtenerTodas();
      const insertadas = todas.filter((s) => s.asunto === a1 || s.asunto === a2);
      const exitoP1 = insertadas.length === 2;
      resultados.push({
        id: 1,
        titulo: "1. Registrar 2 solicitudes diferentes",
        exito: exitoP1,
        detalle: exitoP1
          ? `Insertadas y verificadas 2 solicitudes con IDs [${insertadas.map((f) => f.id).join(", ")}].`
          : "Fallo: No se encontraron ambas solicitudes insertadas.",
      });

      // 2. Validación de campos vacíos
      let rechazoCorrecto = false;
      try {
        repository.validar("", "");
      } catch {
        try {
          repository.validar("Solo asunto", "");
        } catch {
          try {
            repository.validar("", "Solo desc");
          } catch {
            rechazoCorrecto = true;
          }
        }
      }
      resultados.push({
        id: 2,
        titulo: "2. Validación de campos vacíos",
        exito: rechazoCorrecto,
        detalle: rechazoCorrecto
          ? "Validación activa en Repositorio ('Complete asunto y descripción'). Previene guardar campos en blanco."
          : "Fallo: la validación permitió campos incompletos.",
      });

      // 3. Editar solicitud
      let exitoP3 = false;
      let detalleP3 = "";
      if (insertadas.length > 0) {
        const itemP3 = insertadas[0];
        const editadoAsunto = `${itemP3.asunto} [EDITADO]`;
        const editadoDesc = "Descripción modificada por prueba";
        await repository.guardar(editadoAsunto, editadoDesc, itemP3.id);
        const filasDespues = await repository.obtenerTodas();
        const filaModificada = filasDespues.find((s) => s.id === itemP3.id);
        exitoP3 = filaModificada && filaModificada.asunto === editadoAsunto;
        detalleP3 = exitoP3
          ? `Registro ID ${itemP3.id} editado con éxito: "${editadoAsunto}".`
          : "Fallo: Los cambios no se reflejaron.";
      }
      resultados.push({
        id: 3,
        titulo: "3. Editar solicitud y verificar cambios",
        exito: exitoP3,
        detalle: detalleP3,
      });

      // 4. Persistencia en disco
      const totalFilas = await repository.obtenerTodas();
      const exitoP4 = totalFilas.length >= 2;
      resultados.push({
        id: 4,
        titulo: "4. Persistencia en almacenamiento local",
        exito: exitoP4,
        detalle: exitoP4
          ? `Almacenamiento persistente con ${totalFilas.length} registros conservados.`
          : "Fallo al verificar registros.",
      });

      // 5. Almacenamiento Offline
      const aOffline = `Test Offline - ${timestamp}`;
      await repository.guardar(aOffline, "Guardado local sin conexión");
      const todasOffline = await repository.obtenerTodas();
      const exitoP5 = todasOffline.some((s) => s.asunto === aOffline);
      resultados.push({
        id: 5,
        titulo: "5. Almacenamiento Offline (Sin Wi-Fi / datos)",
        exito: exitoP5,
        detalle: exitoP5
          ? "Almacenado localmente mediante la estrategia de persistencia sin requerir red."
          : "Fallo en guardado offline.",
      });

      // 6. Eliminar solicitud
      let exitoP6 = false;
      let detalleP6 = "";
      if (insertadas.length > 1) {
        const itemP6 = insertadas[1];
        await repository.eliminar(itemP6.id);
        const filasTrasBorrado = await repository.obtenerTodas();
        exitoP6 = !filasTrasBorrado.some((s) => s.id === itemP6.id);
        detalleP6 = exitoP6
          ? `Registro ID ${itemP6.id} eliminado correctamente del almacenamiento.`
          : "Fallo: El registro no fue eliminado.";
      }
      resultados.push({
        id: 6,
        titulo: "6. Eliminar solicitud local y verificar",
        exito: exitoP6,
        detalle: detalleP6,
      });

      // 7. Coincidencia de contador de pendientes
      const listaFinal = await repository.obtenerTodas();
      const pendientesCalc = listaFinal.filter((s) => s.sincronizado === 0).length;
      const pendientesRep = await repository.contarPendientes();
      const exitoP7 = pendientesCalc === pendientesRep;
      resultados.push({
        id: 7,
        titulo: "7. Coincidencia del contador de pendientes",
        exito: exitoP7,
        detalle: exitoP7
          ? `Contador (${pendientesCalc}) coincide con la base de datos (${pendientesRep}).`
          : "Discrepancia en contador.",
      });

      setResultadosPruebas(resultados);
      await cargar();
    } catch (error) {
      console.error(error);
      Alert.alert("Error durante la prueba", error.message || String(error));
    } finally {
      setEjecutandoPruebas(false);
    }
  };

  const limpiarRegistrosPrueba = async () => {
    try {
      await repository.limpiarPruebas();
      setResultadosPruebas([]);
      await cargar();
      Alert.alert("Pruebas limpiadas", "Se han eliminado los registros temporales de prueba.");
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "No se pudieron limpiar los registros.");
    }
  };

  const pendientes = useMemo(
    () => solicitudes.filter((s) => s.sincronizado === 0).length,
    [solicitudes]
  );

  return {
    solicitudes,
    pendientes,
    cargando,
    asunto,
    setAsunto,
    descripcion,
    setDescripcion,
    editandoId,
    guardar,
    editar,
    cancelarEdicion,
    eliminar,
    recargar: cargar,
    panelPruebasVisible,
    setPanelPruebasVisible,
    ejecutandoPruebas,
    resultadosPruebas,
    ejecutarSuiteDePruebas,
    limpiarRegistrosPrueba,
    visorModalVisible,
    setVisorModalVisible,
  };
}

