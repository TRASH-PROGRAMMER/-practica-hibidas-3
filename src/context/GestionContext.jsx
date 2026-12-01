import React, {
  createContext,
  useContext,
  useReducer,
  useMemo,
  useCallback,
  useEffect,
} from "react";
import { gestionDatabase } from "../services/storage/GestionDatabase";
import { syncService } from "../services/sync/SyncService";
import { clientSecurityChain } from "../services/security/ClientSecurityChain";

export const CONFIG_MODULOS = {
  ventas: {
    title: "Ventas",
    subtitle: "Registra pedidos y consulta ingresos",
    action: "Registrar venta",
    emptyLabel: "ventas",
  },
  productos: {
    title: "Productos",
    subtitle: "Controla tu catálogo y existencias",
    action: "Nuevo producto",
    emptyLabel: "productos",
  },
  facturas: {
    title: "Facturas",
    subtitle: "Consulta y comparte comprobantes",
    action: "Nueva factura",
    emptyLabel: "facturas",
  },
  clientes: {
    title: "Clientes",
    subtitle: "Gestiona tu cartera de clientes",
    action: "Nuevo cliente",
    emptyLabel: "clientes",
  },
  deudas: {
    title: "Deudas",
    subtitle: "Da seguimiento a saldos pendientes",
    action: "Registrar abono",
    emptyLabel: "deudas",
  },
};

const ESTADO_INICIAL = {
  cargandoDb: true,
  sincronizando: false,
  pendientesSync: 0,
  ultimaSincronizacion: null,
  ventas: [],
  productos: [],
  facturas: [],
  clientes: [],
  deudas: [],
  solicitudesCliente: [],
};

function parsearMonto(valor) {
  if (typeof valor === "number") return valor;
  if (!valor) return 0;
  const limpio = String(valor).replace(/[^0-9.-]+/g, "");
  const num = parseFloat(limpio);
  return Number.isFinite(num) ? num : 0;
}

function gestionReducer(state, action) {
  switch (action.type) {
    case "CARGAR_DESDE_SQLITE": {
      const {
        productos,
        ventas,
        facturas,
        clientes,
        deudas,
        solicitudesCliente,
        pendientesSync,
        ultimaSincronizacion,
      } = action.payload;

      return {
        ...state,
        cargandoDb: false,
        productos: productos || [],
        ventas: ventas || [],
        facturas: facturas || [],
        clientes: clientes || [],
        deudas: deudas || [],
        solicitudesCliente: solicitudesCliente || [],
        pendientesSync: pendientesSync || 0,
        ultimaSincronizacion: ultimaSincronizacion || state.ultimaSincronizacion,
      };
    }

    case "SET_SINCRONIZANDO": {
      return {
        ...state,
        sincronizando: action.payload,
      };
    }

    case "SINCRONIZACION_EXITOSA": {
      const { timestamp } = action.payload;
      return {
        ...state,
        sincronizando: false,
        pendientesSync: 0,
        ultimaSincronizacion: timestamp,
      };
    }

    case "REINICIAR_ESTADO": {
      return ESTADO_INICIAL;
    }

    case "AGREGAR_PRODUCTO": {
      const nuevo = action.payload;
      const yaExiste = state.productos.some(
        (producto) =>
          producto.id === nuevo.id ||
          (nuevo.idempotencyKey &&
            producto.idempotencyKey === nuevo.idempotencyKey)
      );
      if (yaExiste) return state;

      return {
        ...state,
        productos: [nuevo, ...state.productos],
        pendientesSync: state.pendientesSync + 1,
      };
    }

    case "ELIMINAR_PRODUCTO": {
      return {
        ...state,
        productos: state.productos.filter((p) => p.id !== action.payload),
      };
    }

    case "AGREGAR_VENTA": {
      const nuevaVenta = action.payload;
      return {
        ...state,
        ventas: [nuevaVenta, ...state.ventas],
        pendientesSync: state.pendientesSync + 1,
      };
    }

    case "AGREGAR_FACTURA": {
      const nuevaFactura = action.payload;
      return {
        ...state,
        facturas: [nuevaFactura, ...state.facturas],
        pendientesSync: state.pendientesSync + 1,
      };
    }

    case "AGREGAR_CLIENTE": {
      const nuevoCliente = action.payload;
      return {
        ...state,
        clientes: [nuevoCliente, ...state.clientes],
        pendientesSync: state.pendientesSync + 1,
      };
    }

    case "AGREGAR_DEUDA": {
      const nuevaDeuda = action.payload;
      return {
        ...state,
        deudas: [nuevaDeuda, ...state.deudas],
        pendientesSync: state.pendientesSync + 1,
      };
    }

    case "REGISTRAR_ABONO_DEUDA": {
      const { deudaId, nuevoSaldo, nuevoDetalle } = action.payload;
      return {
        ...state,
        pendientesSync: state.pendientesSync + 1,
        deudas: state.deudas
          .map((d) => {
            if (d.id !== deudaId) return d;
            return {
              ...d,
              monto: nuevoSaldo,
              value: `$${nuevoSaldo.toFixed(2)}`,
              detail: nuevoDetalle,
            };
          })
          .filter((d) => d.monto > 0),
      };
    }

    case "CREAR_REGISTRO_MODULO": {
      const { modulo, item } = action.payload;
      const listaActual = state[modulo] || [];
      return {
        ...state,
        [modulo]: [item, ...listaActual],
        pendientesSync: state.pendientesSync + 1,
      };
    }

    case "ELIMINAR_REGISTRO_MODULO": {
      const { modulo, id } = action.payload;
      const listaActual = state[modulo] || [];
      return {
        ...state,
        [modulo]: listaActual.filter((item) => item.id !== id),
      };
    }

    case "AGREGAR_SOLICITUD_CLIENTE": {
      const nuevaSolicitud = action.payload;
      return {
        ...state,
        solicitudesCliente: [nuevaSolicitud, ...state.solicitudesCliente],
        pendientesSync: state.pendientesSync + 1,
      };
    }

    case "ACTUALIZAR_ESTADO_SOLICITUD_CLIENTE": {
      const { id, status } = action.payload;
      return {
        ...state,
        pendientesSync: state.pendientesSync + 1,
        solicitudesCliente: state.solicitudesCliente.map((sol) =>
          sol.id === id ? { ...sol, status } : sol
        ),
      };
    }

    default:
      return state;
  }
}

const GestionContext = createContext(null);

export function GestionProvider({ children }) {
  const [state, dispatch] = useReducer(gestionReducer, ESTADO_INICIAL);

  // ==========================================
  // CARGA INICIAL DESDE SQLITE NATIVO
  // ==========================================
  const recargarDesdeSQLite = useCallback(async () => {
    try {
      const datosDb = await gestionDatabase.obtenerTodo();
      dispatch({ type: "CARGAR_DESDE_SQLITE", payload: datosDb });
      // Mantener respaldo en nube sincronizado
      await syncService.respaldarEstadoEnNube(datosDb);
    } catch (error) {
      console.error("Error al cargar desde SQLite:", error);
    }
  }, []);

  useEffect(() => {
    recargarDesdeSQLite();
  }, [recargarDesdeSQLite]);

  // ==========================================
  // ACCIONES CRUD PERSISTENTES EN SQLITE
  // ==========================================

  const agregarProducto = useCallback(async (producto) => {
    clientSecurityChain.handle({
      operation: "saveProduct",
      product: producto,
    });
    await gestionDatabase.insertarProducto(producto);
    dispatch({ type: "AGREGAR_PRODUCTO", payload: producto });
    return producto;
  }, []);

  const eliminarProducto = useCallback(async (id) => {
    dispatch({ type: "ELIMINAR_PRODUCTO", payload: id });
    try {
      await gestionDatabase.eliminarProducto(id);
    } catch (err) {
      console.error("Error al eliminar producto de SQLite:", err);
    }
  }, []);

  const agregarVenta = useCallback(async (venta) => {
    dispatch({ type: "AGREGAR_VENTA", payload: venta });
    try {
      await gestionDatabase.insertarVenta(venta);
    } catch (err) {
      console.error("Error al guardar venta en SQLite:", err);
    }
  }, []);

  const agregarFactura = useCallback(async (factura) => {
    dispatch({ type: "AGREGAR_FACTURA", payload: factura });
    try {
      await gestionDatabase.insertarFactura(factura);
    } catch (err) {
      console.error("Error al guardar factura en SQLite:", err);
    }
  }, []);

  const agregarCliente = useCallback(async (cliente) => {
    dispatch({ type: "AGREGAR_CLIENTE", payload: cliente });
    try {
      await gestionDatabase.insertarCliente(cliente);
    } catch (err) {
      console.error("Error al guardar cliente en SQLite:", err);
    }
  }, []);

  const agregarDeuda = useCallback(async (deuda) => {
    dispatch({ type: "AGREGAR_DEUDA", payload: deuda });
    try {
      await gestionDatabase.insertarDeuda(deuda);
    } catch (err) {
      console.error("Error al guardar deuda en SQLite:", err);
    }
  }, []);

  const registrarAbono = useCallback(async (deudaId, abono) => {
    const deuda = state.deudas.find((d) => d.id === deudaId);
    if (!deuda) return;
    const montoAbono = parsearMonto(abono);
    const montoActual = deuda.monto || parsearMonto(deuda.value);
    const nuevoSaldo = Math.max(0, montoActual - montoAbono);
    const nuevoDetalle =
      nuevoSaldo === 0
        ? "Deuda cancelada en su totalidad"
        : `${deuda.detail} (Abono: -$${montoAbono.toFixed(2)})`;

    dispatch({
      type: "REGISTRAR_ABONO_DEUDA",
      payload: { deudaId, nuevoSaldo, nuevoDetalle },
    });

    try {
      await gestionDatabase.registrarAbonoDeuda(deudaId, nuevoSaldo, nuevoDetalle);
    } catch (err) {
      console.error("Error al registrar abono en SQLite:", err);
    }
  }, [state.deudas]);

  const crearRegistro = useCallback(
    async (modulo, item) => {
      dispatch({ type: "CREAR_REGISTRO_MODULO", payload: { modulo, item } });
      try {
        if (modulo === "ventas") await gestionDatabase.insertarVenta(item);
        else if (modulo === "productos") await gestionDatabase.insertarProducto(item);
        else if (modulo === "facturas") await gestionDatabase.insertarFactura(item);
        else if (modulo === "clientes") await gestionDatabase.insertarCliente(item);
        else if (modulo === "deudas") await gestionDatabase.insertarDeuda(item);
      } catch (err) {
        console.error(`Error al insertar ${modulo} en SQLite:`, err);
      }
    },
    []
  );

  const eliminarRegistro = useCallback(async (modulo, id) => {
    dispatch({ type: "ELIMINAR_REGISTRO_MODULO", payload: { modulo, id } });
    try {
      if (modulo === "ventas") await gestionDatabase.eliminarVenta(id);
      else if (modulo === "productos") await gestionDatabase.eliminarProducto(id);
      else if (modulo === "facturas") await gestionDatabase.eliminarFactura(id);
      else if (modulo === "clientes") await gestionDatabase.eliminarCliente(id);
      else if (modulo === "deudas") await gestionDatabase.eliminarDeuda(id);
    } catch (err) {
      console.error(`Error al eliminar ${modulo} de SQLite:`, err);
    }
  }, []);

  const agregarSolicitudAbono = useCallback(async (solicitud) => {
    dispatch({ type: "AGREGAR_SOLICITUD_CLIENTE", payload: solicitud });
    try {
      await gestionDatabase.insertarSolicitudAbono(solicitud);
    } catch (err) {
      console.error("Error al guardar solicitud en SQLite:", err);
    }
  }, []);

  const cambiarEstadoSolicitudAbono = useCallback(async (id, status) => {
    dispatch({
      type: "ACTUALIZAR_ESTADO_SOLICITUD_CLIENTE",
      payload: { id, status },
    });
    try {
      await gestionDatabase.actualizarEstadoSolicitudAbono(id, status);
    } catch (err) {
      console.error("Error al actualizar solicitud en SQLite:", err);
    }
  }, []);

  const aprobarSolicitudAbono = useCallback(async (id) => {
    const solicitud = state.solicitudesCliente.find((s) => s.id === id);
    if (!solicitud) return { exito: false, mensaje: "Solicitud no encontrada" };
    if (solicitud.status === "Aprobada") return { exito: false, mensaje: "La solicitud ya fue aprobada" };

    const clienteNombre = solicitud.cliente;
    const montoAbono = solicitud.monto || parsearMonto(solicitud.amount);

    // Buscar deuda del cliente (por nombre)
    const deuda = state.deudas.find((d) => d.name === clienteNombre || d.cliente === clienteNombre);
    if (!deuda) {
      return { exito: false, mensaje: `No se encontró deuda para el cliente ${clienteNombre}` };
    }

    const montoActual = deuda.monto || parsearMonto(deuda.value);
    const nuevoSaldo = Math.max(0, montoActual - montoAbono);
    const nuevoDetalle =
      nuevoSaldo === 0
        ? "Deuda cancelada en su totalidad"
        : `${deuda.detail} (Abono: -$${montoAbono.toFixed(2)})`;

    // 1. Actualizar la deuda (aplicar abono)
    dispatch({
      type: "REGISTRAR_ABONO_DEUDA",
      payload: { deudaId: deuda.id, nuevoSaldo, nuevoDetalle },
    });
    try {
      await gestionDatabase.registrarAbonoDeuda(deuda.id, nuevoSaldo, nuevoDetalle);
    } catch (err) {
      console.error("Error al registrar abono en SQLite:", err);
    }

    // 2. Marcar solicitud como aprobada
    dispatch({
      type: "ACTUALIZAR_ESTADO_SOLICITUD_CLIENTE",
      payload: { id, status: "Aprobada" },
    });
    try {
      await gestionDatabase.actualizarEstadoSolicitudAbono(id, "Aprobada");
    } catch (err) {
      console.error("Error al actualizar solicitud en SQLite:", err);
    }

    // 3. Si la deuda se saldó totalmente, actualizar factura relacionada a "Pagada"
    if (nuevoSaldo === 0 && solicitud.note) {
      const facturaId = solicitud.note.match(/F-\d+/)?.[0];
      if (facturaId) {
        const factura = state.facturas.find((f) => f.id === facturaId);
        if (factura && factura.estado !== "Pagada") {
          const facturaActualizada = { ...factura, estado: "Pagada" };
          // Usar crearRegistro para actualizar (o podríamos agregar un caso específico)
          dispatch({ type: "ELIMINAR_REGISTRO_MODULO", payload: { modulo: "facturas", id: factura.id } });
          dispatch({ type: "CREAR_REGISTRO_MODULO", payload: { modulo: "facturas", item: facturaActualizada } });
          try {
            await gestionDatabase.eliminarFactura(factura.id);
            await gestionDatabase.insertarFactura(facturaActualizada);
          } catch (err) {
            console.error("Error al actualizar factura:", err);
          }
        }
      }
    }

    return {
      exito: true,
      mensaje: nuevoSaldo === 0
        ? `Abono de $${montoAbono.toFixed(2)} aplicado. Deuda de ${clienteNombre} cancelada totalmente.`
        : `Abono de $${montoAbono.toFixed(2)} aplicado. Saldo restante: $${nuevoSaldo.toFixed(2)}.`,
      deudaId: deuda.id,
      nuevoSaldo,
    };
  }, [state.solicitudesCliente, state.deudas, state.facturas]);

  // ==========================================
  // SINCRONIZACIÓN NUBE Y MULTI-DISPOSITIVO
  // ==========================================

  const sincronizarConNube = useCallback(async () => {
    dispatch({ type: "SET_SINCRONIZANDO", payload: true });
    try {
      const pendientes = await gestionDatabase.obtenerCambiosLocalesPendientes();
      const resultadoPush = await syncService.subirCambios(pendientes);

      if (resultadoPush.exito) {
        await gestionDatabase.marcarTodosComoSincronizados(resultadoPush.timestamp);
        // Respaldar snapshot completo
        const estadoDbActual = await gestionDatabase.obtenerTodo();
        await syncService.respaldarEstadoEnNube(estadoDbActual);

        dispatch({
          type: "SINCRONIZACION_EXITOSA",
          payload: { timestamp: resultadoPush.timestamp },
        });

        return {
          exito: true,
          mensaje: `Sincronización completada con la nube. ${pendientes.totalPendientes} registros persistidos y sincronizados.`,
        };
      } else {
        dispatch({ type: "SET_SINCRONIZANDO", payload: false });
        return { exito: false, mensaje: resultadoPush.error };
      }
    } catch (error) {
      dispatch({ type: "SET_SINCRONIZANDO", payload: false });
      return { exito: false, mensaje: error.message };
    }
  }, []);

  const recuperarRespaldoDeNube = useCallback(async () => {
    dispatch({ type: "SET_SINCRONIZANDO", payload: true });
    try {
      const res = await syncService.recuperarRespaldoDeNube();
      if (!res.exito) {
        dispatch({ type: "SET_SINCRONIZANDO", payload: false });
        return { exito: false, mensaje: res.error };
      }

      await gestionDatabase.restaurarRespaldoNube(res.datos);
      await recargarDesdeSQLite();
      return {
        exito: true,
        mensaje: "Base de datos SQLite restaurada exitosamente desde la nube.",
      };
    } catch (error) {
      dispatch({ type: "SET_SINCRONIZANDO", payload: false });
      return { exito: false, mensaje: error.message };
    }
  }, [recargarDesdeSQLite]);

  const simularCambioRemoto = useCallback(
    async (modulo) => {
      const nuevoItem = syncService.generarCambioRemotoDeOtroDispositivo(modulo);
      if (!nuevoItem) return null;

      if (modulo === "ventas") await gestionDatabase.insertarVenta(nuevoItem);
      else if (modulo === "productos") await gestionDatabase.insertarProducto(nuevoItem);
      else if (modulo === "facturas") await gestionDatabase.insertarFactura(nuevoItem);

      await recargarDesdeSQLite();
      return nuevoItem;
    },
    [recargarDesdeSQLite]
  );

  const reiniciarEstado = useCallback(() => {
    dispatch({ type: "REINICIAR_ESTADO" });
  }, []);

  // ==========================================
  // MÉTRICAS CALCULADAS
  // ==========================================
  const metricas = useMemo(() => {
    const sumaVentasMes = state.ventas.reduce(
      (acc, v) => acc + (v.monto ?? parsearMonto(v.value)),
      0
    );
    const totalPorCobrar = state.deudas.reduce(
      (acc, d) => acc + (d.monto ?? parsearMonto(d.value)),
      0
    );
    const clientesConDeuda = state.deudas.length;
    const productosActivos = state.productos.filter((p) => p.active !== false).length;

    return {
      totalVentasMes: sumaVentasMes,
      totalVentasMesFormateado: `$${Math.round(sumaVentasMes).toLocaleString()}`,
      pedidosHoy: state.ventas.length,
      totalPorCobrar,
      totalPorCobrarFormateado: `$${totalPorCobrar.toFixed(2)}`,
      clientesConDeuda,
      productosActivos,
      totalClientes: state.clientes.length,
    };
  }, [state.ventas, state.deudas, state.productos, state.clientes]);

  const value = useMemo(
    () => ({
      cargandoDb: state.cargandoDb,
      sincronizando: state.sincronizando,
      pendientesSync: state.pendientesSync,
      ultimaSincronizacion: state.ultimaSincronizacion,
      modulos: {
        ventas: state.ventas,
        productos: state.productos,
        facturas: state.facturas,
        clientes: state.clientes,
        deudas: state.deudas,
      },
      solicitudesCliente: state.solicitudesCliente,
      configModulos: CONFIG_MODULOS,
      metricas,
      // CRUD
      agregarProducto,
      eliminarProducto,
      agregarVenta,
      agregarFactura,
      agregarCliente,
      agregarDeuda,
      registrarAbono,
      crearRegistro,
      eliminarRegistro,
      agregarSolicitudAbono,
      cambiarEstadoSolicitudAbono,
      aprobarSolicitudAbono,
      recargarDesdeSQLite,
      // Nube & Multi-Dispositivo
      sincronizarConNube,
      recuperarRespaldoDeNube,
      simularCambioRemoto,
      // Auth
      reiniciarEstado,
    }),
    [
      state.cargandoDb,
      state.sincronizando,
      state.pendientesSync,
      state.ultimaSincronizacion,
      state.ventas,
      state.productos,
      state.facturas,
      state.clientes,
      state.deudas,
      state.solicitudesCliente,
      metricas,
      agregarProducto,
      eliminarProducto,
      agregarVenta,
      agregarFactura,
      agregarCliente,
      agregarDeuda,
      registrarAbono,
      crearRegistro,
      eliminarRegistro,
      agregarSolicitudAbono,
      cambiarEstadoSolicitudAbono,
      aprobarSolicitudAbono,
      recargarDesdeSQLite,
      sincronizarConNube,
      recuperarRespaldoDeNube,
      simularCambioRemoto,
      reiniciarEstado,
    ]
  );

  return <GestionContext.Provider value={value}>{children}</GestionContext.Provider>;
}

export function useGestion() {
  const context = useContext(GestionContext);
  if (!context) {
    throw new Error("useGestion debe ser utilizado dentro de un GestionProvider.");
  }
  return context;
}
