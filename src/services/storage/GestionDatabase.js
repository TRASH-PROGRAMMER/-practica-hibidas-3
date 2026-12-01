import * as SQLite from "expo-sqlite";

const DB_NAME = "gestion_negocio.db";

/**
 * Capa de persistencia nativa con SQLite para todas las entidades de Gestión:
 * - productos, ventas, facturas, clientes, deudas y solicitudes_abono.
 * - Soporta flags de sincronización (sincronizado: 0 | 1) y marcas de tiempo (updated_at).
 */
class GestionDatabase {
  constructor() {
    this.db = null;
    this.inicializado = false;
    this.inicializacionPromise = null;
  }

  async getDb() {
    if (!this.db) {
      this.db = await SQLite.openDatabaseAsync(DB_NAME);
    }
    return this.db;
  }

  async inicializar() {
    if (this.inicializado) return;
    if (this.inicializacionPromise) return this.inicializacionPromise;

    this.inicializacionPromise = (async () => {
      try {
        const db = await this.getDb();

        // 1. Crear tablas si no existen
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS productos (
        id TEXT PRIMARY KEY,
        code TEXT,
        name TEXT NOT NULL,
        detail TEXT,
        value TEXT,
        price REAL,
        stock INTEGER,
        category TEXT,
        active INTEGER DEFAULT 1,
        idempotency_key TEXT,
        sincronizado INTEGER DEFAULT 1,
        updated_at TEXT
      );

      CREATE TABLE IF NOT EXISTS ventas (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        detail TEXT,
        value TEXT,
        monto REAL,
        cliente TEXT,
        fecha TEXT,
        sincronizado INTEGER DEFAULT 1,
        updated_at TEXT
      );

      CREATE TABLE IF NOT EXISTS facturas (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        detail TEXT,
        value TEXT,
        monto REAL,
        cliente TEXT,
        fecha TEXT,
        estado TEXT,
        sincronizado INTEGER DEFAULT 1,
        updated_at TEXT
      );

      CREATE TABLE IF NOT EXISTS clientes (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        detail TEXT,
        value TEXT,
        email TEXT,
        compras INTEGER,
        sincronizado INTEGER DEFAULT 1,
        updated_at TEXT
      );

      CREATE TABLE IF NOT EXISTS deudas (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        detail TEXT,
        value TEXT,
        monto REAL,
        vencimiento TEXT,
        cliente TEXT,
        sincronizado INTEGER DEFAULT 1,
        updated_at TEXT
      );

      CREATE TABLE IF NOT EXISTS solicitudes_abono (
        id TEXT PRIMARY KEY,
        cliente TEXT NOT NULL,
        date TEXT,
        amount TEXT,
        monto REAL,
        status TEXT,
        note TEXT,
        sincronizado INTEGER DEFAULT 1,
        updated_at TEXT
      );

      CREATE TABLE IF NOT EXISTS sync_metadata (
        clave TEXT PRIMARY KEY,
        valor TEXT
      );

      CREATE TABLE IF NOT EXISTS tasas_cambio (
        base_code TEXT PRIMARY KEY,
        rates_json TEXT NOT NULL,
        time_last_update_utc TEXT,
        time_last_update_unix INTEGER,
        time_next_update_unix INTEGER,
        fetched_at TEXT
      );
    `);

        await this.asegurarClaveIdempotenciaProductos(db);

        // 2. Sembrar datos iniciales si la base de datos está vacía
        await this.sembrarDatosInicialesSiEsNecesario(db);

        this.inicializado = true;
      } finally {
        this.inicializacionPromise = null;
      }
    })();

    return this.inicializacionPromise;
  }

  async asegurarClaveIdempotenciaProductos(db) {
    const columnas = await db.getAllAsync("PRAGMA table_info(productos)");
    if (!columnas.some((columna) => columna.name === "idempotency_key")) {
      await db.execAsync(
        "ALTER TABLE productos ADD COLUMN idempotency_key TEXT"
      );
    }

    await db.execAsync(
      "CREATE UNIQUE INDEX IF NOT EXISTS idx_productos_idempotency_key ON productos (idempotency_key)"
    );
  }

  async sembrarDatosInicialesSiEsNecesario(db) {
    const conteo = await db.getAllAsync("SELECT COUNT(*) as total FROM productos");
    if (conteo[0]?.total > 0) return; // Ya contiene datos

    await db.withTransactionAsync(() => this.insertarDatosIniciales(db));
  }

  async insertarDatosIniciales(db) {
    const now = new Date().toISOString();

    // Sembrar productos iniciales
    const productosIniciales = [
      ["1", "CAF-500", "Café molido 500 g", "SKU CAF-500 · 24 unidades · Alimentos · Activo", "$8.50", 8.5, 24, "Alimentos", 1, 1, now],
      ["2", "PAN-001", "Pan artesanal", "SKU PAN-001 · 12 unidades · Panadería · Activo", "$2.25", 2.25, 12, "Panadería", 1, 1, now],
      ["3", "MER-250", "Mermelada casera", "SKU MER-250 · 8 unidades · Conservas · Activo", "$4.00", 4.0, 8, "Conservas", 1, 1, now],
      ["4", "GAL-100", "Galletas de avena", "SKU GAL-100 · 15 unidades · Panadería · Activo", "$3.75", 3.75, 15, "Panadería", 1, 1, now],
    ];
    for (const p of productosIniciales) {
      await db.runAsync(
        "INSERT OR IGNORE INTO productos (id, code, name, detail, value, price, stock, category, active, sincronizado, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ...p
      );
    }

    // Sembrar ventas iniciales
    const ventasIniciales = [
      ["V-018", "Venta V-018", "María González · 02 oct 2026", "$42.75", 42.75, "María González", "02 oct 2026", 1, now],
      ["V-017", "Venta V-017", "Carlos Mendoza · 02 oct 2026", "$18.50", 18.50, "Carlos Mendoza", "02 oct 2026", 1, now],
      ["V-016", "Venta V-016", "Cliente mostrador · 02 oct 2026", "$27.90", 27.90, "Cliente mostrador", "02 oct 2026", 1, now],
    ];
    for (const v of ventasIniciales) {
      await db.runAsync(
        "INSERT OR IGNORE INTO ventas (id, name, detail, value, monto, cliente, fecha, sincronizado, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ...v
      );
    }

    // Sembrar facturas iniciales
    const facturasIniciales = [
      ["F-1048", "Factura F-1048", "María González · 02 oct 2026", "$42.75", 42.75, "María González", "02 oct 2026", "Pendiente", 1, now],
      ["F-1047", "Factura F-1047", "Carlos Mendoza · 01 oct 2026", "$18.50", 18.50, "Carlos Mendoza", "01 oct 2026", "Pagada", 1, now],
      ["F-1046", "Factura F-1046", "Tienda La Esquina · 30 sep 2026", "$76.20", 76.20, "Tienda La Esquina", "30 sep 2026", "Pagada", 1, now],
    ];
    for (const f of facturasIniciales) {
      await db.runAsync(
        "INSERT OR IGNORE INTO facturas (id, name, detail, value, monto, cliente, fecha, estado, sincronizado, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ...f
      );
    }

    // Sembrar clientes iniciales
    const clientesIniciales = [
      ["1", "María González", "maria@email.com · 5 compras", "$42.75", "maria@email.com", 5, 1, now],
      ["2", "Carlos Mendoza", "carlos@email.com · 3 compras", "$18.50", "carlos@email.com", 3, 1, now],
      ["3", "Tienda La Esquina", "contacto@esquina.com · 12 compras", "$76.20", "contacto@esquina.com", 12, 1, now],
    ];
    for (const c of clientesIniciales) {
      await db.runAsync(
        "INSERT OR IGNORE INTO clientes (id, name, detail, value, email, compras, sincronizado, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        ...c
      );
    }

    // Sembrar deudas iniciales
    const deudasIniciales = [
      ["1", "María González", "Vence el 08 oct 2026", "$24.00", 24.0, "08 oct 2026", "María González", 1, now],
      ["2", "Carlos Mendoza", "Vence el 12 oct 2026", "$65.50", 65.5, "12 oct 2026", "Carlos Mendoza", 1, now],
    ];
    for (const d of deudasIniciales) {
      await db.runAsync(
        "INSERT OR IGNORE INTO deudas (id, name, detail, value, monto, vencimiento, cliente, sincronizado, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ...d
      );
    }

    // Sembrar solicitudes iniciales
    const solicitudesIniciales = [
      ["AB-003", "María González", "02 oct 2026", "$10.00", 10.0, "En revisión", "Abono a factura F-1048", 1, now],
    ];
    for (const s of solicitudesIniciales) {
      await db.runAsync(
        "INSERT OR IGNORE INTO solicitudes_abono (id, cliente, date, amount, monto, status, note, sincronizado, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ...s
      );
    }

    // Inicializar timestamp de sync
    await db.runAsync(
      "INSERT OR REPLACE INTO sync_metadata (clave, valor) VALUES ('ultima_sincronizacion', ?)",
      now
    );
  }

  // ===============================
  // LECTURA TOTAL DESDE SQLITE
  // ===============================
  async obtenerTodo() {
    await this.inicializar();
    const db = await this.getDb();

    const [productos, ventas, facturas, clientes, deudas, solicitudesCliente, metadata] =
      await Promise.all([
        db.getAllAsync(
          `SELECT id, code, name, detail, value, price, stock, category, active,
                  sincronizado, updated_at
           FROM productos ORDER BY rowid DESC`
        ),
        db.getAllAsync("SELECT * FROM ventas ORDER BY rowid DESC"),
        db.getAllAsync("SELECT * FROM facturas ORDER BY rowid DESC"),
        db.getAllAsync("SELECT * FROM clientes ORDER BY rowid DESC"),
        db.getAllAsync("SELECT * FROM deudas ORDER BY rowid DESC"),
        db.getAllAsync("SELECT * FROM solicitudes_abono ORDER BY rowid DESC"),
        db.getAllAsync("SELECT * FROM sync_metadata"),
      ]);

    // Parsear booleanos
    const productosNormalizados = productos.map((p) => ({
      ...p,
      active: p.active === 1 || p.active === true,
      price: Number(p.price) || 0,
      stock: Number(p.stock) || 0,
    }));

    // Contar registros pendientes de sincronización (sincronizado === 0)
    const pendientesSync = [
      productos,
      ventas,
      facturas,
      clientes,
      deudas,
      solicitudesCliente,
    ].reduce(
      (total, registros) =>
        total +
        registros.reduce(
          (pendientes, registro) =>
            pendientes + (registro.sincronizado === 0 ? 1 : 0),
          0
        ),
      0
    );

    const metaObj = {};
    metadata.forEach((m) => {
      metaObj[m.clave] = m.valor;
    });

    return {
      productos: productosNormalizados,
      ventas,
      facturas,
      clientes,
      deudas,
      solicitudesCliente,
      pendientesSync,
      ultimaSincronizacion: metaObj.ultima_sincronizacion || null,
    };
  }

  // ===============================
  // OPERACIONES CRUD EN SQLITE
  // ===============================

  async insertarProducto(p) {
    await this.inicializar();
    const db = await this.getDb();
    const now = new Date().toISOString();
    const idempotencyKey = p.idempotencyKey || p.id;
    if (!idempotencyKey) {
      throw new Error("Se requiere una clave de idempotencia para guardar el producto.");
    }

    const producto = {
      id: p.id || idempotencyKey,
      code: p.code || "",
      name: p.name,
      detail: p.detail || "",
      value: p.value || `$${(Number(p.price) || 0).toFixed(2)}`,
      price: Number(p.price) || 0,
      stock: Number(p.stock) || 0,
      category: p.category || "",
      active: p.active ? 1 : 0,
    };

    const resultado = await db.runAsync(
      `INSERT OR IGNORE INTO productos
       (id, code, name, detail, value, price, stock, category, active, idempotency_key, sincronizado, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      producto.id,
      producto.code,
      producto.name,
      producto.detail,
      producto.value,
      producto.price,
      producto.stock,
      producto.category,
      producto.active,
      idempotencyKey,
      now
    );

    if (resultado.changes === 0) {
      let existentes = await db.getAllAsync(
        `SELECT id, code, name, detail, value, price, stock, category, active
         FROM productos WHERE idempotency_key = ? LIMIT 1`,
        idempotencyKey
      );
      if (existentes.length === 0) {
        existentes = await db.getAllAsync(
          `SELECT id, code, name, detail, value, price, stock, category, active
           FROM productos WHERE id = ? LIMIT 1`,
          producto.id
        );
      }
      const existente = existentes[0];
      if (!existente) {
        throw new Error("No se pudo guardar el producto por un conflicto de identificador.");
      }

      const mismoProducto =
        existente.code === producto.code &&
        existente.name === producto.name &&
        existente.detail === producto.detail &&
        existente.value === producto.value &&
        Number(existente.price) === producto.price &&
        Number(existente.stock) === producto.stock &&
        existente.category === producto.category &&
        Number(existente.active) === producto.active;

      if (!mismoProducto) {
        throw new Error(
          "La clave de idempotencia ya se utilizó para otro producto."
        );
      }
    }

    return { ...p, ...producto, idempotencyKey };
  }

  async eliminarProducto(id) {
    const db = await this.getDb();
    await db.runAsync("DELETE FROM productos WHERE id = ?", id);
  }

  async insertarVenta(v) {
    const db = await this.getDb();
    const now = new Date().toISOString();
    await db.runAsync(
      `INSERT INTO ventas (id, name, detail, value, monto, cliente, fecha, sincronizado, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      v.id,
      v.name,
      v.detail || "",
      v.value || `$${(v.monto || 0).toFixed(2)}`,
      v.monto || 0,
      v.cliente || "Cliente",
      v.fecha || "Hoy",
      now
    );
  }

  async eliminarVenta(id) {
    const db = await this.getDb();
    await db.runAsync("DELETE FROM ventas WHERE id = ?", id);
  }

  async insertarFactura(f) {
    const db = await this.getDb();
    const now = new Date().toISOString();
    await db.runAsync(
      `INSERT INTO facturas (id, name, detail, value, monto, cliente, fecha, estado, sincronizado, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      f.id,
      f.name,
      f.detail || "",
      f.value || `$${(f.monto || 0).toFixed(2)}`,
      f.monto || 0,
      f.cliente || "Cliente",
      f.fecha || "Hoy",
      f.estado || "Pendiente",
      now
    );
  }

  async eliminarFactura(id) {
    const db = await this.getDb();
    await db.runAsync("DELETE FROM facturas WHERE id = ?", id);
  }

  async insertarCliente(c) {
    const db = await this.getDb();
    const now = new Date().toISOString();
    await db.runAsync(
      `INSERT INTO clientes (id, name, detail, value, email, compras, sincronizado, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
      c.id,
      c.name,
      c.detail || "",
      c.value || "$0.00",
      c.email || "",
      c.compras || 0,
      now
    );
  }

  async eliminarCliente(id) {
    const db = await this.getDb();
    await db.runAsync("DELETE FROM clientes WHERE id = ?", id);
  }

  async insertarDeuda(d) {
    const db = await this.getDb();
    const now = new Date().toISOString();
    await db.runAsync(
      `INSERT INTO deudas (id, name, detail, value, monto, vencimiento, cliente, sincronizado, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      d.id,
      d.name,
      d.detail || "",
      d.value || `$${(d.monto || 0).toFixed(2)}`,
      d.monto || 0,
      d.vencimiento || "Pendiente",
      d.cliente || d.name,
      now
    );
  }

  async registrarAbonoDeuda(id, nuevoMonto, nuevoDetalle) {
    const db = await this.getDb();
    const now = new Date().toISOString();
    if (nuevoMonto <= 0) {
      await db.runAsync("DELETE FROM deudas WHERE id = ?", id);
    } else {
      await db.runAsync(
        "UPDATE deudas SET monto = ?, value = ?, detail = ?, sincronizado = 0, updated_at = ? WHERE id = ?",
        nuevoMonto,
        `$${nuevoMonto.toFixed(2)}`,
        nuevoDetalle,
        now,
        id
      );
    }
  }

  async eliminarDeuda(id) {
    const db = await this.getDb();
    await db.runAsync("DELETE FROM deudas WHERE id = ?", id);
  }

  async insertarSolicitudAbono(s) {
    const db = await this.getDb();
    const now = new Date().toISOString();
    await db.runAsync(
      `INSERT INTO solicitudes_abono (id, cliente, date, amount, monto, status, note, sincronizado, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      s.id,
      s.cliente || "Cliente",
      s.date || "Hoy",
      s.amount || `$${(s.monto || 0).toFixed(2)}`,
      s.monto || 0,
      s.status || "En revisión",
      s.note || "",
      now
    );
  }

  async actualizarEstadoSolicitudAbono(id, status) {
    const db = await this.getDb();
    const now = new Date().toISOString();
    await db.runAsync(
      "UPDATE solicitudes_abono SET status = ?, sincronizado = 0, updated_at = ? WHERE id = ?",
      status,
      now,
      id
    );
  }

  // ===============================
  // OPERACIONES DE SINCRONIZACIÓN Y NUBE
  // ===============================

  async obtenerCambiosLocalesPendientes() {
    const db = await this.getDb();
    const [p, v, f, c, d, s] = await Promise.all([
      db.getAllAsync("SELECT * FROM productos WHERE sincronizado = 0"),
      db.getAllAsync("SELECT * FROM ventas WHERE sincronizado = 0"),
      db.getAllAsync("SELECT * FROM facturas WHERE sincronizado = 0"),
      db.getAllAsync("SELECT * FROM clientes WHERE sincronizado = 0"),
      db.getAllAsync("SELECT * FROM deudas WHERE sincronizado = 0"),
      db.getAllAsync("SELECT * FROM solicitudes_abono WHERE sincronizado = 0"),
    ]);

    return {
      productos: p,
      ventas: v,
      facturas: f,
      clientes: c,
      deudas: d,
      solicitudes_abono: s,
      totalPendientes: p.length + v.length + f.length + c.length + d.length + s.length,
    };
  }

  async marcarTodosComoSincronizados(timestamp) {
    const db = await this.getDb();
    const now = timestamp || new Date().toISOString();
    await db.execAsync(`
      UPDATE productos SET sincronizado = 1;
      UPDATE ventas SET sincronizado = 1;
      UPDATE facturas SET sincronizado = 1;
      UPDATE clientes SET sincronizado = 1;
      UPDATE deudas SET sincronizado = 1;
      UPDATE solicitudes_abono SET sincronizado = 1;
      INSERT OR REPLACE INTO sync_metadata (clave, valor) VALUES ('ultima_sincronizacion', '${now}');
    `);
  }

  async restaurarRespaldoNube(datosRemotos) {
    const db = await this.getDb();
    const now = new Date().toISOString();

    // Limpiar tablas actuales y sobreescribir con datos restaurados de la nube
    await db.execAsync(`
      DELETE FROM productos;
      DELETE FROM ventas;
      DELETE FROM facturas;
      DELETE FROM clientes;
      DELETE FROM deudas;
      DELETE FROM solicitudes_abono;
    `);

    if (datosRemotos.productos) {
      for (const p of datosRemotos.productos) {
        await db.runAsync(
          "INSERT INTO productos (id, code, name, detail, value, price, stock, category, active, sincronizado, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)",
          p.id, p.code, p.name, p.detail, p.value, p.price, p.stock, p.category, p.active ? 1 : 0, now
        );
      }
    }

    if (datosRemotos.ventas) {
      for (const v of datosRemotos.ventas) {
        await db.runAsync(
          "INSERT INTO ventas (id, name, detail, value, monto, cliente, fecha, sincronizado, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)",
          v.id, v.name, v.detail, v.value, v.monto, v.cliente, v.fecha, now
        );
      }
    }

    if (datosRemotos.facturas) {
      for (const f of datosRemotos.facturas) {
        await db.runAsync(
          "INSERT INTO facturas (id, name, detail, value, monto, cliente, fecha, estado, sincronizado, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)",
          f.id, f.name, f.detail, f.value, f.monto, f.cliente, f.fecha, f.estado, now
        );
      }
    }

    if (datosRemotos.clientes) {
      for (const c of datosRemotos.clientes) {
        await db.runAsync(
          "INSERT INTO clientes (id, name, detail, value, email, compras, sincronizado, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)",
          c.id, c.name, c.detail, c.value, c.email, c.compras, now
        );
      }
    }

    if (datosRemotos.deudas) {
      for (const d of datosRemotos.deudas) {
        await db.runAsync(
          "INSERT INTO deudas (id, name, detail, value, monto, vencimiento, cliente, sincronizado, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)",
          d.id, d.name, d.detail, d.value, d.monto, d.vencimiento, d.cliente, now
        );
      }
    }

    if (datosRemotos.solicitudesCliente) {
      for (const s of datosRemotos.solicitudesCliente) {
        await db.runAsync(
          "INSERT INTO solicitudes_abono (id, cliente, date, amount, monto, status, note, sincronizado, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)",
          s.id, s.cliente, s.date, s.amount, s.monto, s.status, s.note, now
        );
      }
    }

    await db.runAsync(
      "INSERT OR REPLACE INTO sync_metadata (clave, valor) VALUES ('ultima_sincronizacion', ?)",
      now
    );
  }

  // ===============================
  // CACHÉ DE TASAS DE CAMBIO (SQLITE)
  // ===============================

  async guardarTasasCambio(tasaData) {
    await this.inicializar();
    const db = await this.getDb();
    const baseCode = tasaData.baseCode || "USD";
    await db.runAsync(
      `INSERT OR REPLACE INTO tasas_cambio
       (base_code, rates_json, time_last_update_utc, time_last_update_unix, time_next_update_unix, fetched_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      baseCode,
      JSON.stringify(tasaData.rates || {}),
      tasaData.timeLastUpdateUtc || "",
      tasaData.timeLastUpdateUnix || 0,
      tasaData.timeNextUpdateUnix || 0,
      tasaData.fetchedAt || new Date().toISOString()
    );
  }

  async obtenerTasasCambio(baseCode = "USD") {
    await this.inicializar();
    const db = await this.getDb();
    const rows = await db.getAllAsync(
      "SELECT * FROM tasas_cambio WHERE base_code = ? LIMIT 1",
      baseCode
    );
    if (!rows || rows.length === 0) return null;

    const row = rows[0];
    try {
      const rates = JSON.parse(row.rates_json);
      return {
        baseCode: row.base_code,
        rates,
        timeLastUpdateUtc: row.time_last_update_utc,
        timeLastUpdateUnix: row.time_last_update_unix,
        timeNextUpdateUnix: row.time_next_update_unix,
        fetchedAt: row.fetched_at,
      };
    } catch {
      return null;
    }
  }
}

export const gestionDatabase = new GestionDatabase();
