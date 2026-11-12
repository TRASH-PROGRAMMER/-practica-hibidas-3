import { SQLiteStorageStrategy } from "../services/storage/SQLiteStorageStrategy";

/**
 * Capa de Repositorio / Lógica de Negocio.
 * Aplica Inversión de Dependencias (DIP): depende del contrato StorageStrategy.
 */
export class SolicitudesRepository {
  constructor(storageStrategy = new SQLiteStorageStrategy()) {
    this.storage = storageStrategy;
  }

  async inicializar() {
    return await this.storage.init();
  }

  async obtenerTodas() {
    return await this.storage.getAll();
  }

  async contarPendientes() {
    return await this.storage.countPendientes();
  }

  validar(asunto, descripcion) {
    if (!asunto || !asunto.trim()) {
      throw new Error("Complete asunto y descripción.");
    }
    if (!descripcion || !descripcion.trim()) {
      throw new Error("Complete asunto y descripción.");
    }
    return true;
  }

  async guardar(asunto, descripcion, id = null) {
    this.validar(asunto, descripcion);

    if (id === null) {
      return await this.storage.create(asunto, descripcion);
    } else {
      await this.storage.update(id, asunto, descripcion);
      return id;
    }
  }

  async eliminar(id) {
    if (!id) throw new Error("ID de solicitud requerido para eliminar.");
    await this.storage.delete(id);
  }

  async limpiarPruebas() {
    if (typeof this.storage.executeRawRun === "function") {
      await this.storage.executeRawRun(
        "DELETE FROM solicitudes WHERE asunto LIKE 'Test %'"
      );
    }
  }

  async ejecutarConsultaCruda(query, ...params) {
    if (typeof this.storage.executeRawQuery === "function") {
      return await this.storage.executeRawQuery(query, ...params);
    }
    return [];
  }

  async ejecutarComandoCrudo(query, ...params) {
    if (typeof this.storage.executeRawRun === "function") {
      return await this.storage.executeRawRun(query, ...params);
    }
    return null;
  }
}

// Singleton con estrategia SQLite por defecto
export const defaultSolicitudesRepository = new SolicitudesRepository();

