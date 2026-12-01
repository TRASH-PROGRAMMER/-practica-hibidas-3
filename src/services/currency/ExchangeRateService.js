import { fetch } from "expo/fetch";
import { Platform } from "react-native";
import { gestionDatabase } from "../storage/GestionDatabase";

export const EXCHANGE_RATE_API_URL = "https://open.er-api.com/v6/latest/USD";
export const EXCHANGE_RATE_PROVIDER_URL = "https://www.exchangerate-api.com";
export const EXCHANGE_RATE_ATTRIBUTION_TEXT = "Rates By Exchange Rate API";

export const MONEDAS_COMUNES = [
  { codigo: "USD", nombre: "Dólar estadounidense", simbolo: "$" },
  { codigo: "EUR", nombre: "Euro", simbolo: "€" },
  { codigo: "COP", nombre: "Peso colombiano", simbolo: "$" },
  { codigo: "PEN", nombre: "Sol peruano", simbolo: "S/" },
  { codigo: "MXN", nombre: "Peso mexicano", simbolo: "$" },
  { codigo: "BRL", nombre: "Real brasileño", simbolo: "R$" },
  { codigo: "CLP", nombre: "Peso chileno", simbolo: "$" },
  { codigo: "ARS", nombre: "Peso argentino", simbolo: "$" },
  { codigo: "BOB", nombre: "Boliviano", simbolo: "Bs" },
  { codigo: "GBP", nombre: "Libra esterlina", simbolo: "£" },
  { codigo: "CAD", nombre: "Dólar canadiense", simbolo: "C$" },
  { codigo: "JPY", nombre: "Yen japonés", simbolo: "¥" },
];

const MAPA_MONEDAS = MONEDAS_COMUNES.reduce((acc, m) => {
  acc[m.codigo] = m;
  return acc;
}, {});

const MESES_CORTOS_ES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

// Respaldo inicial solo si la primera apertura ocurre sin internet ni datos en SQLite
export const TASAS_RESPALDO_LOCAL = {
  baseCode: "USD",
  timeLastUpdateUtc: "Tue, 01 Dec 2026 00:02:31 +0000",
  timeLastUpdateUnix: 1796083351,
  timeNextUpdateUnix: 1796171581,
  fetchedAt: "2026-12-01T00:02:31.000Z",
  rates: {
    USD: 1,
    EUR: 0.918265,
    COP: 3490.52627,
    PEN: 3.47789,
    MXN: 19.691669,
    BRL: 5.55799,
    CLP: 1031.269886,
    ARS: 1608.4695,
    BOB: 11.87785,
    GBP: 0.766688,
    CAD: 1.427587,
    JPY: 159.631828,
  },
};

let memoriaCache = null;

export function obtenerMonedaInfo(codigo) {
  const code = String(codigo || "USD").toUpperCase();
  return (
    MAPA_MONEDAS[code] || {
      codigo: code,
      nombre: code,
      simbolo: code,
    }
  );
}

/**
 * Formatea la fecha de actualización de la tasa en formato español consistente.
 */
export function formatearFechaTasa(timeLastUpdateUtc, timeLastUpdateUnix) {
  let fecha = null;
  if (timeLastUpdateUtc) {
    const parsed = new Date(timeLastUpdateUtc);
    if (!Number.isNaN(parsed.getTime())) {
      fecha = parsed;
    }
  }
  if (!fecha && timeLastUpdateUnix) {
    const parsedUnix = new Date(Number(timeLastUpdateUnix) * 1000);
    if (!Number.isNaN(parsedUnix.getTime())) {
      fecha = parsedUnix;
    }
  }
  if (!fecha) return "Fecha no disponible";

  const dia = String(fecha.getUTCDate()).padStart(2, "0");
  const mes = MESES_CORTOS_ES[fecha.getUTCMonth()] || "";
  const anio = fecha.getUTCFullYear();
  const hora = String(fecha.getUTCHours()).padStart(2, "0");
  const min = String(fecha.getUTCMinutes()).padStart(2, "0");
  return `${dia} ${mes} ${anio} · ${hora}:${min} UTC`;
}

function formatearDecimalTasa(valor) {
  if (!Number.isFinite(valor) || valor <= 0) return "0.00";
  if (valor >= 100) return valor.toFixed(2);
  if (valor >= 0.01) return valor.toFixed(4);
  return valor.toFixed(6);
}

/**
 * Convierte un costo en monedaOrigen a USD usando el mapa `rates` (base USD).
 */
export function convertirCostoAUsd(costoInput, monedaOrigen, rates) {
  const moneda = String(monedaOrigen || "USD").toUpperCase();
  const limpio = String(costoInput ?? "").trim().replace(",", ".");
  const costo = Number(limpio);

  const tasaUsdAMoneda =
    moneda === "USD" ? 1 : Number(rates?.[moneda]);

  const tieneTasa = Number.isFinite(tasaUsdAMoneda) && tasaUsdAMoneda > 0;
  const tasaOrigenAUsd = tieneTasa ? 1 / tasaUsdAMoneda : 0;

  const tasaPrincipalTexto = tieneTasa
    ? `1 ${moneda} = ${formatearDecimalTasa(tasaOrigenAUsd)} USD`
    : "Tasa no disponible";

  const tasaInversaTexto =
    tieneTasa && moneda !== "USD"
      ? `1 USD = ${formatearDecimalTasa(tasaUsdAMoneda)} ${moneda}`
      : null;

  if (!limpio || !Number.isFinite(costo) || costo <= 0) {
    return {
      valido: false,
      tieneTasa,
      costo: 0,
      monedaOrigen: moneda,
      tasaUsdAMoneda,
      tasaOrigenAUsd,
      equivalenteExactoUsd: 0,
      precioUsd: 0,
      equivalenteFormateado: "$0.00 USD",
      precioValor: "$0.00",
      tasaPrincipalTexto,
      tasaInversaTexto,
    };
  }

  if (!tieneTasa) {
    return {
      valido: false,
      tieneTasa: false,
      costo,
      monedaOrigen: moneda,
      tasaUsdAMoneda: 0,
      tasaOrigenAUsd: 0,
      equivalenteExactoUsd: 0,
      precioUsd: 0,
      equivalenteFormateado: "No disponible",
      precioValor: "$0.00",
      tasaPrincipalTexto,
      tasaInversaTexto: null,
    };
  }

  const equivalenteExactoUsd = costo / tasaUsdAMoneda;
  const precioUsd =
    equivalenteExactoUsd < 0.01
      ? Number(equivalenteExactoUsd.toFixed(4))
      : Number(equivalenteExactoUsd.toFixed(2));

  const precioDisplay =
    precioUsd < 0.01 ? precioUsd.toFixed(4) : precioUsd.toFixed(2);

  return {
    valido: precioUsd > 0,
    tieneTasa: true,
    costo,
    costoFormateado: costo.toFixed(2),
    monedaOrigen: moneda,
    tasaUsdAMoneda,
    tasaOrigenAUsd,
    equivalenteExactoUsd,
    precioUsd,
    equivalenteFormateado: `$${precioDisplay} USD`,
    precioValor: `$${precioDisplay}`,
    tasaPrincipalTexto,
    tasaInversaTexto,
  };
}

/**
 * Lee inmediatamente las tasas guardadas en SQLite (o caché en memoria) sin red.
 */
export async function obtenerTasasGuardadasLocal() {
  try {
    const dbCached = await gestionDatabase.obtenerTasasCambio("USD");
    if (dbCached?.rates?.USD) {
      memoriaCache = dbCached;
      return {
        ...dbCached,
        estado: "guardada",
        fechaFormateada: formatearFechaTasa(
          dbCached.timeLastUpdateUtc,
          dbCached.timeLastUpdateUnix
        ),
      };
    }
  } catch (err) {
    console.warn("No se pudo leer tasa guardada desde SQLite:", err);
  }

  const fallback = memoriaCache || TASAS_RESPALDO_LOCAL;
  return {
    ...fallback,
    estado: "guardada",
    fechaFormateada: formatearFechaTasa(
      fallback.timeLastUpdateUtc,
      fallback.timeLastUpdateUnix
    ),
  };
}

function tieneTasas(cache) {
  return Boolean(cache?.rates?.USD);
}

function cacheEstaVigente(cache, ahoraUnix = Math.floor(Date.now() / 1000)) {
  const proximaActualizacion = Number(cache?.timeNextUpdateUnix);
  return (
    tieneTasas(cache) &&
    Number.isFinite(proximaActualizacion) &&
    proximaActualizacion > ahoraUnix
  );
}

function crearResultadoGuardado(cache, error) {
  return {
    ...cache,
    estado: "guardada",
    ...(error ? { error } : {}),
    fechaFormateada: formatearFechaTasa(
      cache.timeLastUpdateUtc,
      cache.timeLastUpdateUnix
    ),
  };
}

/**
 * Obtiene tasas en línea desde ExchangeRate-API y las persiste en SQLite.
 * Solo consulta la API cuando no hay tasas guardadas vigentes.
 * Si no hay conexión o la petición falla, devuelve las tasas guardadas localmente.
 */
export async function obtenerTasasCambio({ signal, timeoutMs = 10000 } = {}) {
  let cachedEnSQLite = null;
  try {
    cachedEnSQLite = await gestionDatabase.obtenerTasasCambio("USD");
    if (tieneTasas(cachedEnSQLite)) {
      memoriaCache = cachedEnSQLite;
    }
  } catch (err) {
    console.warn("Error leyendo tasas previas de SQLite:", err);
  }

  if (signal?.aborted) {
    return { cancelado: true };
  }

  if (cacheEstaVigente(cachedEnSQLite)) {
    return crearResultadoGuardado(cachedEnSQLite);
  }

  if (cacheEstaVigente(memoriaCache)) {
    return crearResultadoGuardado(memoriaCache);
  }

  const cached = tieneTasas(cachedEnSQLite)
    ? cachedEnSQLite
    : tieneTasas(memoriaCache)
    ? memoriaCache
    : null;

  const controller = new AbortController();
  let timeoutId = null;
  let abortedByCaller = false;

  const onCallerAbort = () => {
    abortedByCaller = true;
    controller.abort();
  };

  if (signal) {
    if (signal.aborted) {
      return { cancelado: true };
    }
    signal.addEventListener("abort", onCallerAbort);
  }

  timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const fetchOptions = {
      method: "GET",
      signal: controller.signal,
    };

    if (Platform.OS === "web") {
      fetchOptions.cache = "no-store";
    } else {
      fetchOptions.headers = { "Cache-Control": "no-cache" };
    }

    const response = await fetch(EXCHANGE_RATE_API_URL, fetchOptions);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (data?.result !== "success" || !data?.rates || !data.rates.USD) {
      throw new Error("Respuesta inválida del proveedor de tasas");
    }

    const timeNextUpdateUnix = Number(data.time_next_update_unix);
    if (
      !Number.isFinite(timeNextUpdateUnix) ||
      timeNextUpdateUnix <= Math.floor(Date.now() / 1000)
    ) {
      throw new Error("La respuesta no contiene una próxima actualización válida");
    }

    const payload = {
      baseCode: data.base_code || "USD",
      rates: data.rates,
      timeLastUpdateUtc: data.time_last_update_utc || new Date().toUTCString(),
      timeLastUpdateUnix:
        Number(data.time_last_update_unix) || Math.floor(Date.now() / 1000),
      timeNextUpdateUnix,
      fetchedAt: new Date().toISOString(),
    };

    memoriaCache = payload;
    try {
      await gestionDatabase.guardarTasasCambio(payload);
    } catch (dbErr) {
      console.warn("Error guardando tasas en SQLite:", dbErr);
    }

    return {
      ...payload,
      estado: "en_linea",
      fechaFormateada: formatearFechaTasa(
        payload.timeLastUpdateUtc,
        payload.timeLastUpdateUnix
      ),
    };
  } catch (error) {
    if (abortedByCaller) {
      return { cancelado: true };
    }

    const tieneRespaldoGuardado = tieneTasas(cached) || tieneTasas(memoriaCache);
    const respaldo = cached?.rates?.USD
      ? cached
      : memoriaCache?.rates?.USD
      ? memoriaCache
      : TASAS_RESPALDO_LOCAL;

    return {
      ...crearResultadoGuardado(respaldo, error?.message || "Sin conexión"),
      estado: tieneRespaldoGuardado ? "guardada" : "respaldo",
    };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    if (signal) signal.removeEventListener("abort", onCallerAbort);
  }
}
