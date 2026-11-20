/**
 * Servicio de Sincronización Remota (Sync Engine)
 * - Implementa protocolo Offline-First (Push / Pull)
 * - Respaldo en la nube y recuperación tras reinstalación
 * - Soporte multi-dispositivo con control de versiones y timestamps
 */
class SyncService {
  constructor() {
    this.apiUrl = "https://api.minegocio.local/v1/sync"; // Configurable
    // Almacén simulado en la nube para sincronización multi-dispositivo y recuperación
    this.nubeSimulada = {
      version: 1,
      ultimaActualizacion: new Date().toISOString(),
      datos: null,
    };
  }

  setApiUrl(url) {
    this.apiUrl = url;
  }

  /**
   * PUSH: Enviar cambios locales no sincronizados a la API / Nube
   */
  async subirCambios(cambiosLocales) {
    // Simular latencia de red de 600ms
    await new Promise((resolve) => setTimeout(resolve, 600));

    try {
      // Si existiese una API real en producción, realizaríamos fetch:
      // const res = await fetch(`${this.apiUrl}/push`, { method: "POST", body: JSON.stringify(cambiosLocales) });
      
      const timestamp = new Date().toISOString();
      this.nubeSimulada.ultimaActualizacion = timestamp;
      this.nubeSimulada.version += 1;

      return {
        exito: true,
        registrosSincronizados: cambiosLocales.totalPendientes,
        timestamp,
        mensaje: `${cambiosLocales.totalPendientes} registro(s) sincronizados con la nube.`,
      };
    } catch (error) {
      return {
        exito: false,
        error: error.message || "Error al conectar con la API remota",
      };
    }
  }

  /**
   * PULL: Obtener cambios remotos desde la API generados por otros dispositivos
   */
  async descargarCambios(ultimaSincronizacion) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return {
      exito: true,
      hayNuevosCambios: false,
      timestamp: new Date().toISOString(),
      cambios: [],
    };
  }

  /**
   * RESPALDO COMPLETO EN LA NUBE (Cloud Backup)
   * Permite guardar el estado total para restaurar tras reinstalación o en otro dispositivo.
   */
  async respaldarEstadoEnNube(estadoCompleto) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const timestamp = new Date().toISOString();
    this.nubeSimulada = {
      version: (this.nubeSimulada.version || 1) + 1,
      ultimaActualizacion: timestamp,
      datos: JSON.parse(JSON.stringify(estadoCompleto)),
    };

    return {
      exito: true,
      timestamp,
      mensaje: "Respaldo completo guardado en la nube con éxito.",
    };
  }

  /**
   * RECUPERACIÓN TRAS REINSTALACIÓN (Cloud Restore)
   * Descarga el snapshot completo de la nube para restaurar la base de datos local SQLite.
   */
  async recuperarRespaldoDeNube() {
    await new Promise((resolve) => setTimeout(resolve, 700));

    if (!this.nubeSimulada.datos) {
      return {
        exito: false,
        error: "No existe un respaldo previo en la nube para esta cuenta.",
      };
    }

    return {
      exito: true,
      datos: this.nubeSimulada.datos,
      timestamp: this.nubeSimulada.ultimaActualizacion,
      mensaje: "Datos recuperados exitosamente desde la nube.",
    };
  }

  /**
   * SIMULACIÓN MULTI-DISPOSITIVO:
   * Simula un registro remoto generado desde otro celular o sucursal.
   */
  generarCambioRemotoDeOtroDispositivo(modulo) {
    const timestamp = Date.now();
    const fecha = new Date().toLocaleDateString("es-ES", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    switch (modulo) {
      case "ventas":
        return {
          id: `V-REM-${timestamp.toString().slice(-4)}`,
          name: `Venta Móvil #${timestamp.toString().slice(-4)}`,
          detail: `Sucursal Centro · ${fecha}`,
          value: "$55.00",
          monto: 55.0,
          cliente: "Cliente Sucursal",
          fecha,
        };
      case "productos":
        return {
          id: `PROD-REM-${timestamp.toString().slice(-4)}`,
          code: `REM-${timestamp.toString().slice(-3)}`,
          name: "Producto Remoto Sincronizado",
          detail: `SKU REM-${timestamp.toString().slice(-3)} · 50 unidades · Nuevo`,
          value: "$12.00",
          price: 12.0,
          stock: 50,
          category: "General",
          active: true,
        };
      case "facturas":
        return {
          id: `F-REM-${timestamp.toString().slice(-4)}`,
          name: `Factura F-REM-${timestamp.toString().slice(-4)}`,
          detail: `Emisión remota · ${fecha}`,
          value: "$95.00",
          monto: 95.0,
          cliente: "Empresa Aliada",
          fecha,
          estado: "Pendiente",
        };
      default:
        return null;
    }
  }
}

export const syncService = new SyncService();
