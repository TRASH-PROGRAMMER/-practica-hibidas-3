import { StorageStrategy } from "./StorageStrategy";

/**
 * Estrategia Concreta: Almacenamiento volátil en memoria.
 * Permite ejecutar pruebas unitarias instantáneas sin depender del motor nativo SQLite.
 */
export class MemoryStorageStrategy extends StorageStrategy {
  constructor() {
    super();
    this.registros = [];
    this.siguienteId = 1;
  }

  async init() {
    return true;
  }

  async getAll() {
    return [...this.registros].sort((a, b) => b.id - a.id);
  }

  async create(asunto, descripcion) {
    const id = this.siguienteId++;
    const item = {
      id,
      asunto: asunto.trim(),
      descripcion: descripcion.trim(),
      sincronizado: 0,
    };
    this.registros.unshift(item);
    return id;
  }

  async update(id, asunto, descripcion) {
    const index = this.registros.findIndex((r) => r.id === id);
    if (index !== -1) {
      this.registros[index] = {
        ...this.registros[index],
        asunto: asunto.trim(),
        descripcion: descripcion.trim(),
        sincronizado: 0,
      };
    }
  }

  async delete(id) {
    this.registros = this.registros.filter((r) => r.id !== id);
  }

  async countPendientes() {
    return this.registros.filter((r) => r.sincronizado === 0).length;
  }
}

