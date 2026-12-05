// Generated from the PriceBell OpenAPI document. Do not edit by hand.

import type { OpenString } from "./types.js";

/** Parameters for operations that take none. */
export type EmptyParams = Record<string, never>;

/** Parameters for `checkProduct()` — `POST /products/{id}/check`. */
export interface CheckProductParams {
  /** product_id returned when the product was added */
  id: string;
  /** Answer once the check is done (up to 45 seconds) Default: `false`. */
  wait?: boolean | undefined;
}

/** Parameters for `compareRegions()` — `GET /products/{id}/compare`. */
export interface CompareRegionsParams {
  /** product_id of any of the compared products */
  id: string;
  /** Currency the prices are converted into; the comparison keeps the last one chosen (EUR or USD at first, after the account's language) */
  currency?: OpenString<"EUR" | "USD" | "GBP"> | undefined;
}

/** Parameters for `deleteProduct()` — `DELETE /products/{id}`. */
export interface DeleteProductParams {
  /** product_id returned when the product was added */
  id: string;
}

/** Parameters for `getGoogleProductHistory()` — `GET /history`. */
export interface GetGoogleProductHistoryParams {
  /** Google Shopping product ID (the catalogid in a Google Shopping link) */
  google_product_id: string;
  /** Country whose Google Shopping results are read, in its currency, e.g. us (US): us (USD), gb (GBP), fr (EUR), de (EUR), es (EUR), it (EUR), nl (EUR), be (EUR), at (EUR), ch (CHF), ie (EUR), pt (EUR), pl (PLN), se (SEK), dk (DKK), no (NOK), fi (EUR), cz (CZK), hu (HUF), ro (RON), gr (EUR), ca (CAD),… Default: `"us"`. */
  marketplace?:
    | OpenString<
        | "us"
        | "gb"
        | "fr"
        | "de"
        | "es"
        | "it"
        | "nl"
        | "be"
        | "at"
        | "ch"
        | "ie"
        | "pt"
        | "pl"
        | "se"
        | "dk"
        | "no"
        | "fi"
        | "cz"
        | "hu"
        | "ro"
        | "gr"
        | "ca"
        | "mx"
        | "br"
        | "ar"
        | "cl"
        | "co"
        | "au"
        | "nz"
        | "in"
        | "sg"
        | "ae"
        | "za"
      >
    | undefined;
  /** History period in days. The free plan reads the last 30: history_days says which period was returned. Default: `90`. */
  days?: number | undefined;
}

/** Parameters for `getProduct()` — `GET /products/{id}`. */
export interface GetProductParams {
  /** product_id returned when the product was added */
  id: string;
  /** History period in days. The free plan reads the last 30: history_days says which period was returned. Default: `90`. */
  days?: number | undefined;
}

/** Parameters for `getSellers()` — `GET /products/{id}/sellers`. */
export interface GetSellersParams {
  /** product_id */
  id: string;
}

/** Parameters for `leaveComparison()` — `DELETE /products/{id}/compare`. */
export interface LeaveComparisonParams {
  /** product_id of any of the compared products */
  id: string;
}

/** Parameters for `listProducts()` — `GET /products`. */
export interface ListProductsParams {
  /** Only this product ID */
  google_product_id?: string | undefined;
  /** Only this Google Shopping store */
  marketplace?:
    | OpenString<
        | "us"
        | "gb"
        | "fr"
        | "de"
        | "es"
        | "it"
        | "nl"
        | "be"
        | "at"
        | "ch"
        | "ie"
        | "pt"
        | "pl"
        | "se"
        | "dk"
        | "no"
        | "fi"
        | "cz"
        | "hu"
        | "ro"
        | "gr"
        | "ca"
        | "mx"
        | "br"
        | "ar"
        | "cl"
        | "co"
        | "au"
        | "nz"
        | "in"
        | "sg"
        | "ae"
        | "za"
      >
    | undefined;
  /** Only the products of one of the app's watchlist filters. all: Every tracked product (default). drops: Cheaper now than when the product was added. target: At or below its target price. out_of_stock: No offer at the last check. attention: The last check didn't go through (last_error is set): no cred… Default: `"all"`. */
  filter?:
    | OpenString<
        "all" | "drops" | "target" | "out_of_stock" | "attention" | "paused"
      >
    | undefined;
  /** Page number Default: `1`. */
  page?: number | undefined;
  /** Products per page Default: `20`. */
  limit?: number | undefined;
}

/** Parameters for `searchGoogleShopping()` — `GET /search`. */
export interface SearchGoogleShoppingParams {
  /** Keywords */
  query: string;
  /** Country whose Google Shopping results are read, in its currency, e.g. us (US): us (USD), gb (GBP), fr (EUR), de (EUR), es (EUR), it (EUR), nl (EUR), be (EUR), at (EUR), ch (CHF), ie (EUR), pt (EUR), pl (PLN), se (SEK), dk (DKK), no (NOK), fi (EUR), cz (CZK), hu (HUF), ro (RON), gr (EUR), ca (CAD),… Default: `"us"`. */
  marketplace?:
    | OpenString<
        | "us"
        | "gb"
        | "fr"
        | "de"
        | "es"
        | "it"
        | "nl"
        | "be"
        | "at"
        | "ch"
        | "ie"
        | "pt"
        | "pl"
        | "se"
        | "dk"
        | "no"
        | "fi"
        | "cz"
        | "hu"
        | "ro"
        | "gr"
        | "ca"
        | "mx"
        | "br"
        | "ar"
        | "cl"
        | "co"
        | "au"
        | "nz"
        | "in"
        | "sg"
        | "ae"
        | "za"
      >
    | undefined;
}

/** Parameters for `trackInRegions()` — `POST /products/{id}/compare`. */
export interface TrackInRegionsParams {
  /** product_id of any of the compared products */
  id: string;
  /** Countries (marketplace ids) to also track the product in */
  regions: readonly OpenString<
    | "us"
    | "gb"
    | "fr"
    | "de"
    | "es"
    | "it"
    | "nl"
    | "be"
    | "at"
    | "ch"
    | "ie"
    | "pt"
    | "pl"
    | "se"
    | "dk"
    | "no"
    | "fi"
    | "cz"
    | "hu"
    | "ro"
    | "gr"
    | "ca"
    | "mx"
    | "br"
    | "ar"
    | "cl"
    | "co"
    | "au"
    | "nz"
    | "in"
    | "sg"
    | "ae"
    | "za"
  >[];
  /** Currency the prices are converted into; the comparison keeps the last one chosen (EUR or USD at first, after the account's language) */
  currency?: OpenString<"EUR" | "USD" | "GBP"> | undefined;
}

/** Parameters for `trackProduct()` — `POST /products`. */
export interface TrackProductParams {
  /** product ID (6883422599141817139) or Google Shopping product link. A product ID alone works only for a product PriceBell already knows in that country (a search result, or one added by its link before): otherwise send its Google Shopping link. */
  product: string;
  /** Country whose Google Shopping results are read, in its currency, e.g. us (US): us (USD), gb (GBP), fr (EUR), de (EUR), es (EUR), it (EUR), nl (EUR), be (EUR), at (EUR), ch (CHF), ie (EUR), pt (EUR), pl (PLN), se (SEK), dk (DKK), no (NOK), fi (EUR), cz (CZK), hu (HUF), ro (RON), gr (EUR), ca (CAD),… Default: `"us"`. */
  marketplace?:
    | OpenString<
        | "us"
        | "gb"
        | "fr"
        | "de"
        | "es"
        | "it"
        | "nl"
        | "be"
        | "at"
        | "ch"
        | "ie"
        | "pt"
        | "pl"
        | "se"
        | "dk"
        | "no"
        | "fi"
        | "cz"
        | "hu"
        | "ro"
        | "gr"
        | "ca"
        | "mx"
        | "br"
        | "ar"
        | "cl"
        | "co"
        | "au"
        | "nz"
        | "in"
        | "sg"
        | "ae"
        | "za"
      >
    | undefined;
  /** Email the owner when the price goes at or below this amount (on the free plan, for the first 5 products with an alert). null removes it. */
  target_price?: number | null | undefined;
  /** Minutes between two checks (1440 = daily). Checks faster than daily need a plan or a credit pack: every 60 minutes with a pack or Starter, 30 with Pro, 30 with Business, 5 with Scale, 5 with Volume, 5 with Enterprise. Default: `1440`. */
  interval_minutes?: number | undefined;
  /** Answer once the first check is done (up to 45 seconds) Default: `false`. */
  wait?: boolean | undefined;
}

/** Parameters for `updateComparison()` — `PATCH /products/{id}/compare`. */
export interface UpdateComparisonParams {
  /** product_id of any of the compared products */
  id: string;
  /** Currency the prices are converted into; the comparison keeps the last one chosen (EUR or USD at first, after the account's language) */
  currency?: OpenString<"EUR" | "USD" | "GBP"> | undefined;
  /** Turn the alert on or off */
  alert?: boolean | undefined;
  /** How much cheaper, in %, another country has to be Default: `10`. */
  alert_percent?: number | undefined;
}

/** Parameters for `updateProduct()` — `PATCH /products/{id}`. */
export interface UpdateProductParams {
  /** product_id returned when the product was added */
  id: string;
  /** Email the owner when the price goes at or below this amount (on the free plan, for the first 5 products with an alert). null removes it. */
  target_price?: number | null | undefined;
  /** Minutes between two checks (1440 = daily). Checks faster than daily need a plan or a credit pack: every 60 minutes with a pack or Starter, 30 with Pro, 30 with Business, 5 with Scale, 5 with Volume, 5 with Enterprise. */
  interval_minutes?: number | undefined;
  /** Email when the price drops or the product is offered again (on the free plan, for the first 5 products with an alert) */
  alert_on_drop?: boolean | undefined;
  /** Stop checking (and charging) for now; false resumes, unless our team paused it (paused_by_team) */
  paused?: boolean | undefined;
}
