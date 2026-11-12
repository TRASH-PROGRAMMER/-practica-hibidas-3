/**
 * Interfaz base / Contrato abstracto para el patrón Strategy de almacenamiento.
 * Define las operaciones requeridas independientemente del motor (SQLite, AsyncStorage, Memory, API).
 */
export class StorageStrategy {
  async init() {
    throw new Error("El método init() debe ser implementado.");
  }

  async getAll() {
    throw new Error("El método getAll() debe ser implementado.");
  }

  async create(asunto, descripcion) {
    throw new Error("El método create(asunto, descripcion) debe ser implementado.");
  }

  async update(id, asunto, descripcion) {
    throw new Error("El método update(id, asunto, descripcion) debe ser implementado.");
  }

  async delete(id) {
    throw new Error("El método delete(id) debe ser implementado.");
  }

  async countPendientes() {
    throw new Error("El método countPendientes() debe ser implementado.");
  }
}

