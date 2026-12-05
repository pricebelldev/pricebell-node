// Generated from the PriceBell OpenAPI document. Do not edit by hand.

import type { EndpointDefinition } from "./types.js";

/** Every documented operation, keyed by its snake_case name. */
export const ENDPOINTS = {
  check_product: {
    path: "/products/{id}/check",
    methods: ["POST"],
    response: "json",
    required: ["id"],
  },
  compare_regions: {
    path: "/products/{id}/compare",
    methods: ["GET"],
    response: "json",
    required: ["id"],
  },
  delete_product: {
    path: "/products/{id}",
    methods: ["DELETE"],
    response: "json",
    required: ["id"],
  },
  get_account: {
    path: "/account",
    methods: ["GET"],
    response: "json",
    required: [],
  },
  get_google_product_history: {
    path: "/history",
    methods: ["GET"],
    response: "json",
    required: ["google_product_id"],
  },
  get_product: {
    path: "/products/{id}",
    methods: ["GET"],
    response: "json",
    required: ["id"],
  },
  get_sellers: {
    path: "/products/{id}/sellers",
    methods: ["GET"],
    response: "json",
    required: ["id"],
  },
  leave_comparison: {
    path: "/products/{id}/compare",
    methods: ["DELETE"],
    response: "json",
    required: ["id"],
  },
  list_products: {
    path: "/products",
    methods: ["GET"],
    response: "json",
    required: [],
  },
  search_google_shopping: {
    path: "/search",
    methods: ["GET"],
    response: "json",
    required: ["query"],
  },
  track_in_regions: {
    path: "/products/{id}/compare",
    methods: ["POST"],
    response: "json",
    required: ["id", "regions"],
  },
  track_product: {
    path: "/products",
    methods: ["POST"],
    response: "json",
    required: ["product"],
  },
  update_comparison: {
    path: "/products/{id}/compare",
    methods: ["PATCH"],
    response: "json",
    required: ["id"],
  },
  update_product: {
    path: "/products/{id}",
    methods: ["PATCH"],
    response: "json",
    required: ["id"],
  },
} as const satisfies Record<string, EndpointDefinition>;

export type EndpointName = keyof typeof ENDPOINTS;
