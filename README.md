# PriceBell Node.js SDK

The official Node.js and TypeScript SDK for the [PriceBell](https://www.pricebell.dev) Google Shopping price tracking API.

Track Google Shopping prices in 33 countries with a scheduled watchlist, price history, sellers, cross-country comparison and alerts.

The SDK exposes **14 typed methods**, one per documented endpoint, plus a generic `request()` for anything else.

## Requirements

- Node.js 20 or newer

## Installation

```sh
npm install @pricebell/sdk
```

The SDK works with TypeScript and JavaScript (ES modules). The examples below use TypeScript; JavaScript users can use the same API by omitting TypeScript-only syntax.

## Get your API key

[Sign up for PriceBell](https://www.pricebell.dev/signup) or sign in to your existing account, then copy your API key from the [dashboard](https://www.pricebell.dev/app). Store it securely, for example in the `PRICEBELL_API_KEY` environment variable, which the client reads by default.

## Quick start

```ts
import { PriceBellClient } from "@pricebell/sdk";

const client = new PriceBellClient({ apiKey: process.env.PRICEBELL_API_KEY });

const response = await client.searchGoogleShopping({ query: "airpods pro 2" });
console.log(response.data);
```

Every method takes a parameter object that mirrors the [API reference](https://www.pricebell.dev/docs) (snake_case names, exactly as documented) and an optional `RequestOptions` object.

## HTTP methods

Each method uses the HTTP verb of its endpoint. `GET` and `DELETE` send parameters in the query string; `POST` and `PATCH` send them as a JSON body, except `wait` on `/products/{id}/check`, which stays in the query string. A `null` in a JSON body is sent: `updateProduct({ id, target_price: null })`, or `clearTargetPrice(id)`, removes the target price.

`undefined` is omitted, `null` and empty arrays are left out of the query string, `false` and `0` are sent, and arrays repeat the parameter name (`a=1&a=2`).

## Any endpoint

`request()` reaches any path, including endpoints released after this SDK version:

```ts
const response = await client.request("GET", "/account");
```

## Responses

- `JsonResponse` — `kind: "json"`, the parsed body in `data` (pass a type argument to type it: `client.searchGoogleShopping<MyType>(…)`).
- `BinaryResponse` — `kind: "binary"`, the body in `bytes` and its `contentType`.

Both keep the buffered `rawResponse` (status, headers, content type, body bytes).

## Errors

```ts
import { PriceBellApiError } from "@pricebell/sdk";

try {
  await client.searchGoogleShopping({ query: "airpods pro 2" });
} catch (error) {
  if (error instanceof PriceBellApiError) {
    console.error(error.status, error.message, error.responseBody);
  }
  throw error;
}
```

| Error                            | When                                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------------------ |
| `PriceBellConfigurationError`    | Missing API key, invalid options or unsupported method.                                    |
| `PriceBellSerializationError`    | A required parameter is missing or a value can't be sent.                                  |
| `PriceBellTransportError`        | Network failure or client-side timeout.                                                    |
| `PriceBellApiError`              | The API answered with a non-2xx status (`status`, `errorCode`, `message`, `responseBody`). |
| `PriceBellResponseDecodingError` | A success response could not be decoded.                                                   |

All of them extend `PriceBellError`. Common statuses: `400` invalid parameters, `401` invalid API key, `402` the free plan's monthly requests are used up (`api_limit`), `429` rate limit exceeded.

## Retries

Requests are retried up to 3 times after a network error, a `408`, `500`, `502`, `503` or `504`. Other statuses, such as `400`, `401`, `402`, `404` or `429`, and client-side timeouts are not retried: the API's rate limits last until the hour (or the day) is over, and on the free plan every retry would count as a request. The delay starts at 1 second and grows 1.5× per retry (capped at 30 seconds); a `Retry-After` header wins.

```ts
const client = new PriceBellClient({ maxRetries: 5, retryDelay: 500 });

// or for one request
await client.searchGoogleShopping(
  { query: "airpods pro 2" },
  { maxRetries: 0 },
);
```

## Batch requests

`batch()` runs a task per item with at most 10 in flight (`concurrency`), and returns one result per item in input order, shaped like `Promise.allSettled`. One failure never stops the others.

```ts
const inputs = ["airpods pro 2", "nintendo switch 2", "dyson v15"];
const results = await client.batch(
  inputs,
  (query) => client.searchGoogleShopping({ query }),
  { concurrency: 5 },
);

for (const result of results) {
  if (result.status === "fulfilled") console.log(result.value.data);
  else console.error(inputs[result.index], result.reason);
}
```

| Constant                 | Default  | Description                                     |
| ------------------------ | -------- | ----------------------------------------------- |
| `DEFAULT_CONCURRENCY`    | `10`     | Tasks run at the same time by batch             |
| `DEFAULT_TIMEOUT_MS`     | `120000` | Request timeout (milliseconds)                  |
| `MAX_RETRIES`            | `3`      | Retry attempts after a network error, a 408/5xx |
| `RETRY_BACKOFF_FACTOR`   | `1.5`    | Exponential backoff multiplier                  |
| `DEFAULT_RETRY_DELAY_MS` | `1000`   | Delay before the first retry (milliseconds)     |

## Timeouts and cancellation

```ts
const client = new PriceBellClient({ timeout: 60_000 }); // default 120000 ms, 0 disables

await client.searchGoogleShopping(
  { query: "airpods pro 2" },
  {
    signal: AbortSignal.timeout(30_000),
  },
);
```

## Advanced: custom Fetch transport

```ts
import { PriceBellClient, type PriceBellFetch } from "@pricebell/sdk";

const loggingFetch: PriceBellFetch = async (input, init) => {
  const response = await fetch(input, init);
  console.log(init.method, String(input), response.status);
  return response;
};

const client = new PriceBellClient({ fetch: loggingFetch });
```

## Endpoints

14 methods, generated from the [OpenAPI document](https://www.pricebell.dev/openapi.json).

| Method                      | HTTP                            | Description                                                                                                                                  |
| --------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `checkProduct()`            | POST `/products/{id}/check`     | Asks for a check right away (1 credit), at most once per 5 minutes; earlier calls return the product unchanged. A paused product has to be…  |
| `compareRegions()`          | GET `/products/{id}/compare`    | The same product tracked in several countries, cheapest first: each country's local price, the price converted into the comparison's curren… |
| `deleteProduct()`           | DELETE `/products/{id}`         | Removes the product and its price history.                                                                                                   |
| `getAccount()`              | GET `/account`                  | Your plan, the credits left (monthly allowance and packs), how many products you track and the credits they use per month, the credits each… |
| `getGoogleProductHistory()` | GET `/history`                  | Every price PriceBell read for a product ID on a marketplace over the period, whoever tracks it, oldest first, with the lowest, highest and… |
| `getProduct()`              | GET `/products/{id}`            | The product's latest state and every price read of the period, oldest first. The history covers every read of this product ID on this marke… |
| `getSellers()`              | GET `/products/{id}/sellers`    | The sellers of a tracked product at its latest check, cheapest first: each offer that is the product as sold new (accessories, used, refurb… |
| `leaveComparison()`         | DELETE `/products/{id}/compare` | The product leaves its comparison and stays tracked on its own.                                                                              |
| `listProducts()`            | GET `/products`                 | Your watchlist, newest first, with each product's latest state and its recent prices (trend). Filter with google_product_id (and marketplac… |
| `searchGoogleShopping()`    | GET `/search`                   | Google Shopping search results (sponsored included), to find the product ID of a product. Free, limited to 30 searches per hour.             |
| `trackInRegions()`          | POST `/products/{id}/compare`   | Tracks the same product in other countries, each one a product of your watchlist (its own checks and credits, within your plan's product li… |
| `trackProduct()`            | POST `/products`                | Adds a product ID or a Google Shopping link to your watchlist. A product ID alone works only for a product PriceBell already knows in that…  |
| `updateComparison()`        | PATCH `/products/{id}/compare`  | The currency prices are converted into, and the "cheaper in another country" alert: an email (and chat channels) when another country's con… |
| `updateProduct()`           | PATCH `/products/{id}`          | Target price, drop alerts, check interval, or pause. Send only what changes. On the free plan, alerts (price drop, offered again, target pr… |

## All PriceBell SDKs

| SDK        | Package                                                                   | Install                                       |
| ---------- | ------------------------------------------------------------------------- | --------------------------------------------- |
| Node.js    | [`@pricebell/sdk`](https://www.npmjs.com/package/@pricebell/sdk)          | `npm install @pricebell/sdk`                  |
| Python     | [`pricebell`](https://pypi.org/project/pricebell/)                        | `pip install pricebell`                       |
| Go         | [`pricebell-go`](https://pkg.go.dev/github.com/pricebelldev/pricebell-go) | `go get github.com/pricebelldev/pricebell-go` |
| .NET       | [`PriceBell`](https://www.nuget.org/packages/PriceBell)                   | `dotnet add package PriceBell`                |
| Ruby       | [`pricebell`](https://rubygems.org/gems/pricebell)                        | `gem install pricebell`                       |
| PHP        | [`pricebell/sdk`](https://packagist.org/packages/pricebell/sdk)           | `composer require pricebell/sdk`              |
| Java       | [`pricebell-java`](https://github.com/pricebelldev/pricebell-java)        | build from source, see its README             |
| CLI        | [`@pricebell/cli`](https://www.npmjs.com/package/@pricebell/cli)          | `npm install -g @pricebell/cli`               |
| MCP server | [`@pricebell/mcp`](https://www.npmjs.com/package/@pricebell/mcp)          | `npx -y @pricebell/mcp`                       |

## Trademarks

Google and Google Shopping are trademarks of Google LLC. PriceBell is not affiliated with, endorsed or sponsored by Google.

## License

MIT — see [LICENSE](LICENSE).
