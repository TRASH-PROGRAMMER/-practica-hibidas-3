import * as SQLite from "expo-sqlite";
import { StorageStrategy } from "./StorageStrategy";

/**
 * Estrategia Concreta: Almacenamiento local mediante SQLite nativo.
 * Encapsula la conexión, DDL, transacciones y consultas SQL.
 */
export class SQLiteStorageStrategy extends StorageStrategy {
  constructor(databaseName = "solicitudes.db") {
    super();
    this.databaseName = databaseName;
    this.db = null;
  }

  async init() {
    if (this.db) return this.db;
    this.db = await SQLite.openDatabaseAsync(this.databaseName);
    await this.db.execAsync(`
      CREATE TABLE IF NOT EXISTS solicitudes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        asunto TEXT NOT NULL,
        descripcion TEXT NOT NULL,
        sincronizado INTEGER NOT NULL DEFAULT 0
      );
    `);
    return this.db;
  }

  async ensureInitialized() {
    if (!this.db) {
      await this.init();
    }
  }

  async getAll() {
    await this.ensureInitialized();
    return await this.db.getAllAsync(
      "SELECT * FROM solicitudes ORDER BY id DESC"
    );
  }

  async create(asunto, descripcion) {
    await this.ensureInitialized();
    const resultado = await this.db.runAsync(
      "INSERT INTO solicitudes (asunto, descripcion, sincronizado) VALUES (?, ?, 0)",
      asunto.trim(),
      descripcion.trim()
    );
    return resultado.lastInsertRowId;
  }

  async update(id, asunto, descripcion) {
    await this.ensureInitialized();
    await this.db.runAsync(
      "UPDATE solicitudes SET asunto = ?, descripcion = ?, sincronizado = 0 WHERE id = ?",
      asunto.trim(),
      descripcion.trim(),
      id
    );
  }

  async delete(id) {
    await this.ensureInitialized();
    await this.db.runAsync("DELETE FROM solicitudes WHERE id = ?", id);
  }

  async countPendientes() {
    await this.ensureInitialized();
    const filas = await this.db.getAllAsync(
      "SELECT COUNT(*) as total FROM solicitudes WHERE sincronizado = 0"
    );
    return filas[0]?.total ?? 0;
  }

  async executeRawQuery(query, ...params) {
    await this.ensureInitialized();
    return await this.db.getAllAsync(query, ...params);
  }

  async executeRawRun(query, ...params) {
    await this.ensureInitialized();
    return await this.db.runAsync(query, ...params);
  }
}

