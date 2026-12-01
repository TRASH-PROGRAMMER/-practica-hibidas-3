import { formatearFechaTasa } from "../services/currency/ExchangeRateService";
import {
  ExchangeRateApiStrategy,
  ExchangeRateFallbackStrategy,
  SQLiteExchangeRateStrategy,
} from "../strategies/ExchangeRateStrategies";

function tieneTasas(cache) {
  return Number.isFinite(Number(cache?.rates?.USD)) && Number(cache.rates.USD) > 0;
}

function crearResultado(cache, estado) {
  return {
    ...cache,
    estado,
    fechaFormateada: formatearFechaTasa(
      cache.timeLastUpdateUtc,
      cache.timeLastUpdateUnix
    ),
  };
}

function cacheEstaVigente(cache, ahoraUnix) {
  const proximaActualizacion = Number(cache?.timeNextUpdateUnix);
  return (
    tieneTasas(cache) &&
    Number.isFinite(proximaActualizacion) &&
    proximaActualizacion > ahoraUnix
  );
}

export class ExchangeRateRepository {
  constructor({
    cacheStrategy,
    apiStrategy,
    fallbackStrategy,
  } = {}) {
    this.cacheStrategy = cacheStrategy || new SQLiteExchangeRateStrategy();
    this.apiStrategy = apiStrategy || new ExchangeRateApiStrategy();
    this.fallbackStrategy =
      fallbackStrategy || new ExchangeRateFallbackStrategy();
    this.cacheEnMemoria = null;
  }

  async obtenerTasasGuardadasLocal() {
    try {
      const cache = await this.cacheStrategy.obtener("USD");
      if (tieneTasas(cache)) {
        this.cacheEnMemoria = cache;
        return crearResultado(cache, "guardada");
      }
    } catch (error) {
      console.warn("No se pudo leer tasa guardada desde SQLite:", error);
    }

    if (tieneTasas(this.cacheEnMemoria)) {
      return crearResultado(this.cacheEnMemoria, "guardada");
    }

    return this.fallbackStrategy.recuperar();
  }

  async obtenerTasasCambio({ signal, timeoutMs = 10000 } = {}) {
    let cacheSQLite = null;

    try {
      cacheSQLite = await this.cacheStrategy.obtener("USD");
      if (tieneTasas(cacheSQLite)) {
        this.cacheEnMemoria = cacheSQLite;
      }
    } catch (error) {
      console.warn("Error leyendo tasas previas de SQLite:", error);
    }

    if (signal?.aborted) {
      return { cancelado: true };
    }

    const ahoraUnix = Math.floor(Date.now() / 1000);
    if (cacheEstaVigente(cacheSQLite, ahoraUnix)) {
      return crearResultado(cacheSQLite, "guardada");
    }
    if (cacheEstaVigente(this.cacheEnMemoria, ahoraUnix)) {
      return crearResultado(this.cacheEnMemoria, "guardada");
    }

    const cacheAnterior = tieneTasas(cacheSQLite)
      ? cacheSQLite
      : tieneTasas(this.cacheEnMemoria)
      ? this.cacheEnMemoria
      : null;

    try {
      const payload = await this.apiStrategy.consultar({ signal, timeoutMs });
      if (payload?.cancelado || signal?.aborted) {
        return { cancelado: true };
      }

      this.cacheEnMemoria = payload;
      try {
        await this.cacheStrategy.guardar(payload);
      } catch (error) {
        console.warn("Error guardando tasas en SQLite:", error);
      }

      return crearResultado(payload, "en_linea");
    } catch (error) {
      if (signal?.aborted) {
        return { cancelado: true };
      }

      const tasasAnteriores = cacheAnterior || this.cacheEnMemoria;
      return this.fallbackStrategy.recuperar(tasasAnteriores, error);
    }
  }
}

export const exchangeRateRepository = new ExchangeRateRepository();
