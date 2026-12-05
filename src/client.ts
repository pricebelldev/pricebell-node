import {
  PriceBellApiError,
  PriceBellConfigurationError,
  PriceBellResponseDecodingError,
  PriceBellSerializationError,
  PriceBellTransportError,
} from "./errors.js";
import { ENDPOINTS, type EndpointName } from "./endpoints.js";
import type * as Params from "./params.js";
import { encodeQueryPairs, serializeRequest } from "./serialization.js";
import type {
  ApiResponse,
  BatchOptions,
  BatchResult,
  BinaryResponse,
  HttpMethod,
  JsonResponse,
  RawResponse,
  RequestOptions,
  PriceBellClientOptions,
  PriceBellFetch,
} from "./types.js";
import { VERSION } from "./version.js";

export const DEFAULT_BASE_URL = "https://www.pricebell.dev/api/v1";
export const DEFAULT_TIMEOUT_MS = 120_000;
/** Retries after a network error or a 408, 500, 502, 503 or 504 response. */
export const MAX_RETRIES = 3;
/** Delay before the first retry, in milliseconds. */
export const DEFAULT_RETRY_DELAY_MS = 1_000;
/** Each retry waits this many times longer than the previous one (a Retry-After header wins). */
export const RETRY_BACKOFF_FACTOR = 1.5;
/** Longest wait between two attempts, in milliseconds. */
export const MAX_RETRY_DELAY_MS = 30_000;
/** Tasks run at the same time by batch(). */
export const DEFAULT_CONCURRENCY = 10;
const RETRYABLE_STATUSES = new Set([408, 500, 502, 503, 504]);

function isRetryable(rawResponse: RawResponse): boolean {
  return RETRYABLE_STATUSES.has(rawResponse.status);
}
const API_KEY_ENVIRONMENT_VARIABLE = "PRICEBELL_API_KEY";

type EmptyParams = Params.EmptyParams;

/**
 * Official PriceBell API client. Create one instance and reuse it.
 */
export class PriceBellClient {
  readonly #apiKey: string;
  readonly #baseUrl: string;
  readonly #timeout: number;
  readonly #maxRetries: number;
  readonly #retryDelay: number;
  readonly #headers: Readonly<Record<string, string>>;
  readonly #fetch: PriceBellFetch;

  constructor(options: PriceBellClientOptions = {}) {
    if (
      typeof options !== "object" ||
      options === null ||
      Array.isArray(options)
    ) {
      throw new PriceBellConfigurationError(
        "PriceBellClient options must be an object.",
      );
    }
    const apiKey =
      options.apiKey ?? readEnvironment(API_KEY_ENVIRONMENT_VARIABLE);
    if (typeof apiKey !== "string" || apiKey.trim().length === 0) {
      throw new PriceBellConfigurationError(
        `A non-blank PriceBell API key is required. Pass apiKey or set ${API_KEY_ENVIRONMENT_VARIABLE}.`,
      );
    }
    try {
      new Headers({ Authorization: `Bearer ${apiKey}` });
    } catch (cause) {
      throw new PriceBellConfigurationError(
        "The PriceBell API key cannot be used in an HTTP header.",
        { cause },
      );
    }

    const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    let parsedBaseUrl: URL;
    try {
      parsedBaseUrl = new URL(baseUrl);
    } catch (cause) {
      throw new PriceBellConfigurationError(
        "baseUrl must be an absolute URL.",
        { cause },
      );
    }
    if (
      parsedBaseUrl.protocol !== "https:" &&
      parsedBaseUrl.protocol !== "http:"
    ) {
      throw new PriceBellConfigurationError("baseUrl must use http or https.");
    }

    const timeout = options.timeout ?? DEFAULT_TIMEOUT_MS;
    if (
      typeof timeout !== "number" ||
      !Number.isFinite(timeout) ||
      timeout < 0
    ) {
      throw new PriceBellConfigurationError(
        "timeout must be a non-negative number of milliseconds.",
      );
    }

    const maxRetries = options.maxRetries ?? MAX_RETRIES;
    if (!Number.isInteger(maxRetries) || maxRetries < 0) {
      throw new PriceBellConfigurationError(
        "maxRetries must be a non-negative integer.",
      );
    }
    const retryDelayMs = options.retryDelay ?? DEFAULT_RETRY_DELAY_MS;
    if (
      typeof retryDelayMs !== "number" ||
      !Number.isFinite(retryDelayMs) ||
      retryDelayMs < 0
    ) {
      throw new PriceBellConfigurationError(
        "retryDelay must be a non-negative number of milliseconds.",
      );
    }

    const fetchImplementation = options.fetch ?? globalThis.fetch;
    if (typeof fetchImplementation !== "function") {
      throw new PriceBellConfigurationError(
        "A Fetch-compatible transport is required.",
      );
    }

    this.#apiKey = apiKey;
    this.#baseUrl = baseUrl.replace(/\/+$/, "");
    this.#timeout = timeout;
    this.#maxRetries = maxRetries;
    this.#retryDelay = retryDelayMs;
    this.#headers = Object.freeze({ ...(options.headers ?? {}) });
    this.#fetch = options.fetch ?? globalThis.fetch.bind(globalThis);
  }

  /**
   * Sends any request to the PriceBell API. Use it for endpoints released after this SDK version.
   * GET and DELETE parameters travel in the query string; POST and PATCH parameters travel in a JSON body.
   */
  async request<T = any>(
    method: HttpMethod,
    path: string,
    params?: Readonly<Record<string, unknown>> | null,
    options?: RequestOptions | null,
  ): Promise<ApiResponse<T>> {
    return this.#send<T>(method, path, params, options, "any");
  }

  /**
   * Runs `task` for every item with at most `concurrency` tasks in flight (default 10) and returns one result per
   * item, in input order. A failing item never stops the others.
   *
   * ```ts
   * const results = await client.batch(ids, (id) => client.someEndpoint({ query: id }));
   * ```
   */
  async batch<I, T>(
    items: Iterable<I>,
    task: (item: I, index: number) => Promise<T>,
    options: BatchOptions = {},
  ): Promise<BatchResult<T>[]> {
    const list = [...items];
    const concurrency = options.concurrency ?? DEFAULT_CONCURRENCY;
    if (!Number.isInteger(concurrency) || concurrency < 1) {
      throw new PriceBellConfigurationError(
        "concurrency must be a positive integer.",
      );
    }
    const results: BatchResult<T>[] = new Array(list.length);
    let next = 0;
    const worker = async (): Promise<void> => {
      while (next < list.length) {
        const index = next++;
        options.signal?.throwIfAborted();
        try {
          results[index] = {
            status: "fulfilled",
            index,
            value: await task(list[index]!, index),
          };
        } catch (reason) {
          results[index] = { status: "rejected", index, reason };
        }
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(concurrency, list.length) }, worker),
    );
    return results;
  }

  /**
   * Check the price now. Asks for a check right away (1 credit), at most once per 5 minutes; earlier calls return the product unchanged. A paused product has to be resumed first. The check runs in the background; with wait=true the answer waits for it. Read last_e…
   *
   * `POST /products/{id}/check`
   */
  checkProduct<T = any>(
    params: Params.CheckProductParams,
    options?: RequestOptions | null,
  ): Promise<JsonResponse<T>> {
    return this.#call("check_product", params, options) as Promise<
      JsonResponse<T>
    >;
  }

  /**
   * Compare a product across countries. The same product tracked in several countries, cheapest first: each country's local price, the price converted into the comparison's currency, and how much dearer it is than the cheapest (gap_percent). home is the country the comparison st…
   *
   * `GET /products/{id}/compare`
   */
  compareRegions<T = any>(
    params: Params.CompareRegionsParams,
    options?: RequestOptions | null,
  ): Promise<JsonResponse<T>> {
    return this.#call("compare_regions", params, options) as Promise<
      JsonResponse<T>
    >;
  }

  /**
   * Stop tracking a product. Removes the product and its price history.
   *
   * `DELETE /products/{id}`
   */
  deleteProduct<T = any>(
    params: Params.DeleteProductParams,
    options?: RequestOptions | null,
  ): Promise<JsonResponse<T>> {
    return this.#call("delete_product", params, options) as Promise<
      JsonResponse<T>
    >;
  }

  /**
   * Plan and remaining credits. Your plan, the credits left (monthly allowance and packs), how many products you track and the credits they use per month, the credits each alert email costs, the days of history you can read and, on the free plan, the API and MCP requests…
   *
   * `GET /account`
   */
  getAccount<T = any>(
    params?: EmptyParams | null,
    options?: RequestOptions | null,
  ): Promise<JsonResponse<T>> {
    return this.#call("get_account", params, options) as Promise<
      JsonResponse<T>
    >;
  }

  /**
   * Price history of any product ID. Every price PriceBell read for a product ID on a marketplace over the period, whoever tracks it, oldest first, with the lowest, highest and average of those prices. A price the store gave in another currency than the marketplace's isn't pa…
   *
   * `GET /history`
   */
  getGoogleProductHistory<T = any>(
    params: Params.GetGoogleProductHistoryParams,
    options?: RequestOptions | null,
  ): Promise<JsonResponse<T>> {
    return this.#call("get_google_product_history", params, options) as Promise<
      JsonResponse<T>
    >;
  }

  /**
   * Get a product and its price history. The product's latest state and every price read of the period, oldest first. The history covers every read of this product ID on this marketplace, including those made before you added it, so a product added today can come with months of p…
   *
   * `GET /products/{id}`
   */
  getProduct<T = any>(
    params: Params.GetProductParams,
    options?: RequestOptions | null,
  ): Promise<JsonResponse<T>> {
    return this.#call("get_product", params, options) as Promise<
      JsonResponse<T>
    >;
  }

  /**
   * Get a product's sellers. The sellers of a tracked product at its latest check, cheapest first: each offer that is the product as sold new (accessories, used, refurbished and rental offers, copies and multipacks are left out by the check), who sells it, its price a…
   *
   * `GET /products/{id}/sellers`
   */
  getSellers<T = any>(
    params: Params.GetSellersParams,
    options?: RequestOptions | null,
  ): Promise<JsonResponse<T>> {
    return this.#call("get_sellers", params, options) as Promise<
      JsonResponse<T>
    >;
  }

  /**
   * Take a product out of its comparison. The product leaves its comparison and stays tracked on its own.
   *
   * `DELETE /products/{id}/compare`
   */
  leaveComparison<T = any>(
    params: Params.LeaveComparisonParams,
    options?: RequestOptions | null,
  ): Promise<JsonResponse<T>> {
    return this.#call("leave_comparison", params, options) as Promise<
      JsonResponse<T>
    >;
  }

  /**
   * List tracked products. Your watchlist, newest first, with each product's latest state and its recent prices (trend). Filter with google_product_id (and marketplace) to know if a product is tracked, or with filter to get the same lists as the app's tabs.
   *
   * `GET /products`
   */
  listProducts<T = any>(
    params?: Params.ListProductsParams | null,
    options?: RequestOptions | null,
  ): Promise<JsonResponse<T>> {
    return this.#call("list_products", params, options) as Promise<
      JsonResponse<T>
    >;
  }

  /**
   * Search Google Shopping. Google Shopping search results (sponsored included), to find the product ID of a product. Free, limited to 30 searches per hour.
   *
   * `GET /search`
   */
  searchGoogleShopping<T = any>(
    params: Params.SearchGoogleShoppingParams,
    options?: RequestOptions | null,
  ): Promise<JsonResponse<T>> {
    return this.#call("search_google_shopping", params, options) as Promise<
      JsonResponse<T>
    >;
  }

  /**
   * Also track a product in other countries. Tracks the same product in other countries, each one a product of your watchlist (its own checks and credits, within your plan's product limit: all of them fit, or none is added), searched there with the product's title, with its drop aler…
   *
   * `POST /products/{id}/compare`
   */
  trackInRegions<T = any>(
    params: Params.TrackInRegionsParams,
    options?: RequestOptions | null,
  ): Promise<JsonResponse<T>> {
    return this.#call("track_in_regions", params, options) as Promise<
      JsonResponse<T>
    >;
  }

  /**
   * Track a product. Adds a product ID or a Google Shopping link to your watchlist. A product ID alone works only for a product PriceBell already knows in that country (a search result, or one added by its link before): otherwise send its Google Shopping link.…
   *
   * `POST /products`
   */
  trackProduct<T = any>(
    params: Params.TrackProductParams,
    options?: RequestOptions | null,
  ): Promise<JsonResponse<T>> {
    return this.#call("track_product", params, options) as Promise<
      JsonResponse<T>
    >;
  }

  /**
   * Set the comparison's currency and alert. The currency prices are converted into, and the "cheaper in another country" alert: an email (and chat channels) when another country's converted price is at least alert_percent below home's, once when it gets there, then again only after…
   *
   * `PATCH /products/{id}/compare`
   */
  updateComparison<T = any>(
    params: Params.UpdateComparisonParams,
    options?: RequestOptions | null,
  ): Promise<JsonResponse<T>> {
    return this.#call("update_comparison", params, options) as Promise<
      JsonResponse<T>
    >;
  }

  /**
   * Change alerts and checks. Target price, drop alerts, check interval, or pause. Send only what changes. On the free plan, alerts (price drop, offered again, target price) email for the first 5 products added among the active ones with an alert set; the others stay t…
   *
   * `PATCH /products/{id}`
   */
  updateProduct<T = any>(
    params: Params.UpdateProductParams,
    options?: RequestOptions | null,
  ): Promise<JsonResponse<T>> {
    return this.#call("update_product", params, options) as Promise<
      JsonResponse<T>
    >;
  }

  /** Removes the product's target price: PATCH /products/{id} with `{"target_price": null}`. */
  clearTargetPrice<T = any>(
    id: string,
    options?: RequestOptions | null,
  ): Promise<JsonResponse<T>> {
    return this.#call(
      "update_product",
      { id, target_price: null },
      options,
    ) as Promise<JsonResponse<T>>;
  }

  async #call(
    name: EndpointName,
    params: Readonly<object> | null | undefined,
    options: RequestOptions | null | undefined,
  ): Promise<ApiResponse> {
    const endpoint = ENDPOINTS[name];
    const supported: readonly HttpMethod[] = endpoint.methods;
    const method = options?.method ?? supported[0] ?? "GET";
    if (!supported.includes(method)) {
      throw new PriceBellConfigurationError(
        `${endpoint.path} supports ${supported.join(", ")}, not ${method}.`,
      );
    }
    const values = (params ?? {}) as Readonly<Record<string, unknown>>;
    for (const name of endpoint.required as readonly string[]) {
      if (values[name] === undefined || values[name] === null) {
        throw new PriceBellSerializationError(
          `The "${name}" parameter is required.`,
          name,
        );
      }
    }
    return this.#send(
      method,
      endpoint.path,
      values,
      { ...options, method },
      endpoint.response,
    );
  }

  async #send<T>(
    method: HttpMethod,
    path: string,
    params: Readonly<Record<string, unknown>> | null | undefined,
    options: RequestOptions | null | undefined,
    expected: "json" | "any",
  ): Promise<ApiResponse<T>> {
    if (
      method !== "GET" &&
      method !== "POST" &&
      method !== "PATCH" &&
      method !== "DELETE"
    ) {
      throw new PriceBellConfigurationError(
        `Unsupported HTTP method: ${String(method)}.`,
      );
    }
    if (typeof path !== "string" || !path.startsWith("/")) {
      throw new PriceBellConfigurationError(
        'The request path must start with "/".',
      );
    }
    const serialized = serializeRequest(method, path, params);
    const url = new URL(this.#baseUrl + serialized.path);
    if (serialized.query.length > 0)
      url.search = encodeQueryPairs(serialized.query);

    const headers = new Headers({
      Accept: "application/json, */*;q=0.8",
      "User-Agent": `pricebell-node/${VERSION}`,
      ...this.#headers,
      ...(options?.headers ?? {}),
      Authorization: `Bearer ${this.#apiKey}`,
    });
    const init: RequestInit = { method, headers, redirect: "manual" };
    if (serialized.body !== undefined) {
      headers.set("Content-Type", "application/json");
      init.body = JSON.stringify(serialized.body);
    }

    const timeout = options?.timeout ?? this.#timeout;
    const maxRetries = options?.maxRetries ?? this.#maxRetries;
    let rawResponse: RawResponse;
    for (let attempt = 0; ; attempt++) {
      options?.signal?.throwIfAborted();
      const signals: AbortSignal[] = [];
      if (options?.signal) signals.push(options.signal);
      const deadline = timeout > 0 ? AbortSignal.timeout(timeout) : undefined;
      if (deadline) signals.push(deadline);
      if (signals.length > 0)
        init.signal =
          signals.length === 1 ? signals[0]! : AbortSignal.any(signals);

      try {
        const response = await this.#fetch(url, init);
        const body = new Uint8Array(await response.arrayBuffer());
        rawResponse = createRawResponse(response, body);
      } catch (cause) {
        if (options?.signal?.aborted) throw cause;
        if (deadline?.aborted) {
          throw new PriceBellTransportError(
            `PriceBell request timed out after ${timeout} ms.`,
            cause,
          );
        }
        if (attempt < maxRetries) {
          await sleep(
            retryDelay(this.#retryDelay, attempt, undefined),
            options?.signal ?? undefined,
          );
          continue;
        }
        throw new PriceBellTransportError(
          "PriceBell request failed before an HTTP response body was received.",
          cause,
        );
      }

      if (rawResponse.status >= 200 && rawResponse.status <= 299) break;
      if (isRetryable(rawResponse) && attempt < maxRetries) {
        const retryAfter = rawResponse.headers.get("retry-after")?.[0];
        await sleep(
          retryDelay(this.#retryDelay, attempt, retryAfter),
          options?.signal ?? undefined,
        );
        continue;
      }
      throw createApiError(rawResponse);
    }
    return decodeSuccessResponse<T>(rawResponse, expected);
  }
}

function retryDelay(
  baseMs: number,
  attempt: number,
  retryAfter: string | undefined,
): number {
  const seconds = retryAfter === undefined ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0)
    return Math.min(seconds * 1_000, 60_000);
  return Math.min(baseMs * RETRY_BACKOFF_FACTOR ** attempt, MAX_RETRY_DELAY_MS);
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function readEnvironment(name: string): string | undefined {
  const env = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env;
  const value = env?.[name];
  return value === undefined || value === "" ? undefined : value;
}

function createRawResponse(response: Response, body: Uint8Array): RawResponse {
  const headers = new Map<string, readonly string[]>();
  for (const [name, value] of response.headers) {
    headers.set(name.toLowerCase(), Object.freeze([value]));
  }
  const getSetCookie = (
    response.headers as Headers & { getSetCookie?: () => string[] }
  ).getSetCookie;
  if (typeof getSetCookie === "function") {
    const values = getSetCookie.call(response.headers);
    if (values.length > 0)
      headers.set("set-cookie", Object.freeze([...values]));
  }
  return {
    status: response.status,
    statusText: response.statusText,
    headers,
    contentType: response.headers.get("content-type"),
    body,
  };
}

function createApiError(rawResponse: RawResponse): PriceBellApiError {
  const parsed = tryParseJson(rawResponse.body);
  const objectBody =
    parsed.ok && isJsonObject(parsed.value) ? parsed.value : null;
  // The API answers {"error": {"code", "message"}}.
  const nestedError = objectBody?.["error"];
  let errorMessage: string | undefined =
    isJsonObject(nestedError) && typeof nestedError["message"] === "string"
      ? nestedError["message"]
      : undefined;
  const errorCode =
    isJsonObject(nestedError) && typeof nestedError["code"] === "string"
      ? nestedError["code"]
      : undefined;
  for (const key of ["error", "message", "error_message", "detail"]) {
    const value = objectBody?.[key];
    if (typeof value === "string" && value.length > 0) {
      errorMessage = value;
      break;
    }
  }
  return new PriceBellApiError({
    rawResponse,
    ...(parsed.ok ? { responseBody: parsed.value } : {}),
    ...(errorMessage === undefined ? {} : { errorMessage }),
    ...(errorCode === undefined ? {} : { errorCode }),
  });
}

function decodeSuccessResponse<T>(
  rawResponse: RawResponse,
  expected: "json" | "any",
): ApiResponse<T> {
  if (!isJsonMediaType(rawResponse.contentType)) {
    if (expected === "json") {
      throw new PriceBellResponseDecodingError(
        "PriceBell returned a successful non-JSON response for a JSON operation.",
        rawResponse,
        new TypeError(
          `Unexpected content type: ${rawResponse.contentType ?? "none"}.`,
        ),
      );
    }
    const binary: BinaryResponse = {
      kind: "binary",
      bytes: rawResponse.body,
      contentType: rawResponse.contentType,
      rawResponse,
    };
    return binary;
  }
  const parsed = tryParseJson(rawResponse.body);
  if (!parsed.ok) {
    throw new PriceBellResponseDecodingError(
      "PriceBell returned a successful JSON response that could not be decoded.",
      rawResponse,
      parsed.cause,
    );
  }
  const json: JsonResponse<T> = {
    kind: "json",
    data: parsed.value as T,
    rawResponse,
  };
  return json;
}

function isJsonMediaType(contentType: string | null): boolean {
  if (contentType === null) return false;
  const mediaType = contentType.split(";", 1)[0]?.trim().toLowerCase();
  return (
    mediaType === "application/json" || Boolean(mediaType?.endsWith("+json"))
  );
}

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function tryParseJson(
  body: Uint8Array,
): { ok: true; value: unknown } | { ok: false; cause: unknown } {
  try {
    return { ok: true, value: JSON.parse(new TextDecoder().decode(body)) };
  } catch (cause) {
    return { ok: false, cause };
  }
}
