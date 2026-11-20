import React, { createContext, useContext, useReducer, useMemo, useCallback } from "react";

/**
 * Módulos y metadatos de configuración inicial de Gestión
 */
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
  ventas: [
    {
      id: "V-018",
      name: "Venta V-018",
      detail: "María González · 02 oct 2026",
      value: "$42.75",
      monto: 42.75,
      cliente: "María González",
      fecha: "02 oct 2026",
    },
    {
      id: "V-017",
      name: "Venta V-017",
      detail: "Carlos Mendoza · 02 oct 2026",
      value: "$18.50",
      monto: 18.50,
      cliente: "Carlos Mendoza",
      fecha: "02 oct 2026",
    },
    {
      id: "V-016",
      name: "Venta V-016",
      detail: "Cliente mostrador · 02 oct 2026",
      value: "$27.90",
      monto: 27.90,
      cliente: "Cliente mostrador",
      fecha: "02 oct 2026",
    },
  ],
  productos: [
    {
      id: "1",
      code: "CAF-500",
      name: "Café molido 500 g",
      detail: "SKU CAF-500 · 24 unidades · Alimentos · Activo",
      value: "$8.50",
      price: 8.5,
      stock: 24,
      category: "Alimentos",
      active: true,
    },
    {
      id: "2",
      code: "PAN-001",
      name: "Pan artesanal",
      detail: "SKU PAN-001 · 12 unidades · Panadería · Activo",
      value: "$2.25",
      price: 2.25,
      stock: 12,
      category: "Panadería",
      active: true,
    },
    {
      id: "3",
      code: "MER-250",
      name: "Mermelada casera",
      detail: "SKU MER-250 · 8 unidades · Conservas · Activo",
      value: "$4.00",
      price: 4.0,
      stock: 8,
      category: "Conservas",
      active: true,
    },
    {
      id: "4",
      code: "GAL-100",
      name: "Galletas de avena",
      detail: "SKU GAL-100 · 15 unidades · Panadería · Activo",
      value: "$3.75",
      price: 3.75,
      stock: 15,
      category: "Panadería",
      active: true,
    },
  ],
  facturas: [
    {
      id: "F-1048",
      name: "Factura F-1048",
      detail: "María González · 02 oct 2026",
      value: "$42.75",
      monto: 42.75,
      cliente: "María González",
      fecha: "02 oct 2026",
      estado: "Pendiente",
    },
    {
      id: "F-1047",
      name: "Factura F-1047",
      detail: "Carlos Mendoza · 01 oct 2026",
      value: "$18.50",
      monto: 18.50,
      cliente: "Carlos Mendoza",
      fecha: "01 oct 2026",
      estado: "Pagada",
    },
    {
      id: "F-1046",
      name: "Factura F-1046",
      detail: "Tienda La Esquina · 30 sep 2026",
      value: "$76.20",
      monto: 76.20,
      cliente: "Tienda La Esquina",
      fecha: "30 sep 2026",
      estado: "Pagada",
    },
  ],
  clientes: [
    {
      id: "1",
      name: "María González",
      detail: "maria@email.com · 5 compras",
      value: "$42.75",
      email: "maria@email.com",
      compras: 5,
    },
    {
      id: "2",
      name: "Carlos Mendoza",
      detail: "carlos@email.com · 3 compras",
      value: "$18.50",
      email: "carlos@email.com",
      compras: 3,
    },
    {
      id: "3",
      name: "Tienda La Esquina",
      detail: "contacto@esquina.com · 12 compras",
      value: "$76.20",
      email: "contacto@esquina.com",
      compras: 12,
    },
  ],
  deudas: [
    {
      id: "1",
      name: "María González",
      detail: "Vence el 08 oct 2026",
      value: "$24.00",
      monto: 24.0,
      vencimiento: "08 oct 2026",
      cliente: "María González",
    },
    {
      id: "2",
      name: "Carlos Mendoza",
      detail: "Vence el 12 oct 2026",
      value: "$65.50",
      monto: 65.5,
      vencimiento: "12 oct 2026",
      cliente: "Carlos Mendoza",
    },
  ],
  solicitudesCliente: [
    {
      id: "AB-003",
      date: "02 oct 2026",
      amount: "$10.00",
      monto: 10.0,
      status: "En revisión",
      note: "Abono a factura F-1048",
      cliente: "María González",
    },
  ],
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
    case "AGREGAR_PRODUCTO": {
      const nuevo = action.payload;
      return {
        ...state,
        productos: [nuevo, ...state.productos],
      };
    }

    case "ACTUALIZAR_PRODUCTO": {
      const { id, datos } = action.payload;
      return {
        ...state,
        productos: state.productos.map((prod) =>
          prod.id === id ? { ...prod, ...datos } : prod
        ),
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
      };
    }

    case "AGREGAR_FACTURA": {
      const nuevaFactura = action.payload;
      return {
        ...state,
        facturas: [nuevaFactura, ...state.facturas],
      };
    }

    case "AGREGAR_CLIENTE": {
      const nuevoCliente = action.payload;
      return {
        ...state,
        clientes: [nuevoCliente, ...state.clientes],
      };
    }

    case "AGREGAR_DEUDA": {
      const nuevaDeuda = action.payload;
      return {
        ...state,
        deudas: [nuevaDeuda, ...state.deudas],
      };
    }

    case "REGISTRAR_ABONO_DEUDA": {
      const { deudaId, abono } = action.payload;
      const montoAbono = parsearMonto(abono);
      return {
        ...state,
        deudas: state.deudas
          .map((d) => {
            if (d.id !== deudaId) return d;
            const nuevoSaldo = Math.max(0, (d.monto || parsearMonto(d.value)) - montoAbono);
            return {
              ...d,
              monto: nuevoSaldo,
              value: `$${nuevoSaldo.toFixed(2)}`,
              detail: nuevoSaldo === 0 ? "Deuda cancelada en su totalidad" : `${d.detail} (Abono: -$${montoAbono.toFixed(2)})`,
            };
          })
          .filter((d) => d.monto > 0), // Remueve o mantiene según necesidad
      };
    }

    case "CREAR_REGISTRO_MODULO": {
      const { modulo, item } = action.payload;
      const listaActual = state[modulo] || [];
      return {
        ...state,
        [modulo]: [item, ...listaActual],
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
      };
    }

    case "ACTUALIZAR_ESTADO_SOLICITUD_CLIENTE": {
      const { id, status } = action.payload;
      return {
        ...state,
        solicitudesCliente: state.solicitudesCliente.map((sol) =>
          sol.id === id ? { ...sol, status } : sol
        ),
      };
    }

    case "REINICIAR_ESTADO": {
      return ESTADO_INICIAL;
    }

    default:
      return state;
  }
}

const GestionContext = createContext(null);

export function GestionProvider({ children }) {
  const [state, dispatch] = useReducer(gestionReducer, ESTADO_INICIAL);

  // --- Operaciones de sincronización ---

  const agregarProducto = useCallback((producto) => {
    dispatch({ type: "AGREGAR_PRODUCTO", payload: producto });
  }, []);

  const actualizarProducto = useCallback((id, datos) => {
    dispatch({ type: "ACTUALIZAR_PRODUCTO", payload: { id, datos } });
  }, []);

  const eliminarProducto = useCallback((id) => {
    dispatch({ type: "ELIMINAR_PRODUCTO", payload: id });
  }, []);

  const agregarVenta = useCallback((venta) => {
    dispatch({ type: "AGREGAR_VENTA", payload: venta });
  }, []);

  const agregarFactura = useCallback((factura) => {
    dispatch({ type: "AGREGAR_FACTURA", payload: factura });
  }, []);

  const agregarCliente = useCallback((cliente) => {
    dispatch({ type: "AGREGAR_CLIENTE", payload: cliente });
  }, []);

  const agregarDeuda = useCallback((deuda) => {
    dispatch({ type: "AGREGAR_DEUDA", payload: deuda });
  }, []);

  const registrarAbono = useCallback((deudaId, abono) => {
    dispatch({ type: "REGISTRAR_ABONO_DEUDA", payload: { deudaId, abono } });
  }, []);

  const crearRegistro = useCallback((modulo, item) => {
    dispatch({ type: "CREAR_REGISTRO_MODULO", payload: { modulo, item } });
  }, []);

  const eliminarRegistro = useCallback((modulo, id) => {
    dispatch({ type: "ELIMINAR_REGISTRO_MODULO", payload: { modulo, id } });
  }, []);

  const agregarSolicitudAbono = useCallback((solicitud) => {
    dispatch({ type: "AGREGAR_SOLICITUD_CLIENTE", payload: solicitud });
  }, []);

  const cambiarEstadoSolicitudAbono = useCallback((id, status) => {
    dispatch({ type: "ACTUALIZAR_ESTADO_SOLICITUD_CLIENTE", payload: { id, status } });
  }, []);

  const reiniciarEstado = useCallback(() => {
    dispatch({ type: "REINICIAR_ESTADO" });
  }, []);

  // --- Métricas computadas y sincronizadas en tiempo real ---
  const metricas = useMemo(() => {
    // Total de ventas acumuladas
    const sumaVentasRecientes = state.ventas.reduce(
      (acc, v) => acc + (v.monto ?? parsearMonto(v.value)),
      0
    );
    // Base inicial mensual de la tienda ($1,159.85 + ventas recientes)
    const totalVentasMes = 1159.85 + sumaVentasRecientes;

    // Total de pedidos
    const pedidosHoy = state.ventas.length + 15; // 15 pedidos previos del día

    // Total por cobrar (deudas acumuladas)
    const totalPorCobrar = state.deudas.reduce(
      (acc, d) => acc + (d.monto ?? parsearMonto(d.value)),
      0
    );

    // Clientes con deudas pendientes
    const clientesConDeuda = state.deudas.length;

    // Conteo de catálogo activo
    const productosActivos = state.productos.filter((p) => p.active !== false).length;

    // Total de clientes registrados
    const totalClientes = state.clientes.length + 25; // 25 clientes históricos

    return {
      totalVentasMes,
      totalVentasMesFormateado: `$${Math.round(totalVentasMes).toLocaleString()}`,
      pedidosHoy,
      totalPorCobrar,
      totalPorCobrarFormateado: `$${totalPorCobrar.toFixed(2)}`,
      clientesConDeuda,
      productosActivos,
      totalClientes,
    };
  }, [state.ventas, state.deudas, state.productos, state.clientes]);

  const value = useMemo(
    () => ({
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
      // Acciones CRUD
      agregarProducto,
      actualizarProducto,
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
      reiniciarEstado,
    }),
    [
      state.ventas,
      state.productos,
      state.facturas,
      state.clientes,
      state.deudas,
      state.solicitudesCliente,
      metricas,
      agregarProducto,
      actualizarProducto,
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
