import { fetch as expoFetch } from "expo/fetch";
import { Platform } from "react-native";
import { gestionDatabase } from "../services/storage/GestionDatabase";
import { clientSecurityChain } from "../services/security/ClientSecurityChain";
import {
  EXCHANGE_RATE_API_URL,
  formatearFechaTasa,
  TASAS_RESPALDO_LOCAL,
} from "../services/currency/ExchangeRateService";

function crearResultado(cache, estado, error) {
  return {
    ...cache,
    estado,
    ...(error ? { error } : {}),
    fechaFormateada: formatearFechaTasa(
      cache.timeLastUpdateUtc,
      cache.timeLastUpdateUnix
    ),
  };
}

export class ExchangeRateApiStrategy {
  constructor({ request = expoFetch, platform = Platform.OS } = {}) {
    this.request = request;
    this.platform = platform;
  }

  async consultar({ signal, timeoutMs = 10000 } = {}) {
    if (signal?.aborted) {
      return { cancelado: true };
    }

    const controller = new AbortController();
    let timeoutId;
    let agotadoPorTimeout = false;
    const abortarPorCaller = () => controller.abort();

    if (signal) {
      signal.addEventListener("abort", abortarPorCaller, { once: true });
    }
    timeoutId = setTimeout(() => {
      agotadoPorTimeout = true;
      controller.abort();
    }, timeoutMs);

    try {
      clientSecurityChain.handle({
        operation: "externalRequest",
        url: EXCHANGE_RATE_API_URL,
      });

      const opciones = {
        method: "GET",
        signal: controller.signal,
      };

      if (this.platform === "web") {
        opciones.cache = "no-store";
      } else {
        opciones.headers = { "Cache-Control": "no-cache" };
      }

      const response = await this.request(EXCHANGE_RATE_API_URL, opciones);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      const tasas = data?.rates;
      const timeNextUpdateUnix = Number(data?.time_next_update_unix);
      if (
        data?.result !== "success" ||
        (data?.base_code && data.base_code !== "USD") ||
        !Number.isFinite(Number(tasas?.USD)) ||
        Number(tasas.USD) !== 1 ||
        !Number.isFinite(timeNextUpdateUnix) ||
        timeNextUpdateUnix <= Math.floor(Date.now() / 1000)
      ) {
        throw new Error("Respuesta inválida del proveedor de tasas");
      }

      return {
        baseCode: "USD",
        rates: tasas,
        timeLastUpdateUtc: data.time_last_update_utc || new Date().toUTCString(),
        timeLastUpdateUnix:
          Number(data.time_last_update_unix) || Math.floor(Date.now() / 1000),
        timeNextUpdateUnix,
        fetchedAt: new Date().toISOString(),
      };
    } catch (error) {
      if (signal?.aborted && !agotadoPorTimeout) {
        return { cancelado: true };
      }
      if (agotadoPorTimeout) {
        throw new Error("Tiempo de espera agotado al consultar ExchangeRate-API");
      }
      throw error;
    } finally {
      clearTimeout(timeoutId);
      if (signal) {
        signal.removeEventListener("abort", abortarPorCaller);
      }
    }
  }
}

export class SQLiteExchangeRateStrategy {
  constructor({ database = gestionDatabase } = {}) {
    this.database = database;
  }

  async obtener(baseCode = "USD") {
    return this.database.obtenerTasasCambio(baseCode);
  }

  async guardar(tasas) {
    return this.database.guardarTasasCambio(tasas);
  }
}

export class ExchangeRateFallbackStrategy {
  constructor({ tasasRespaldo = TASAS_RESPALDO_LOCAL } = {}) {
    this.tasasRespaldo = tasasRespaldo;
  }

  recuperar(cache, error) {
    const tieneCache = Number.isFinite(Number(cache?.rates?.USD)) &&
      Number(cache.rates.USD) > 0;
    const tasas = tieneCache ? cache : this.tasasRespaldo;
    return crearResultado(
      tasas,
      tieneCache ? "guardada" : "respaldo",
      error?.message || error
    );
  }
}
