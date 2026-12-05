import { PriceBellApiError, PriceBellClient } from "@pricebell/sdk";

const client = new PriceBellClient({ apiKey: process.env.PRICEBELL_API_KEY });

try {
  // Any endpoint, including ones released after this SDK version.
  const response = await client.request("GET", "/account");
  if (response.kind === "json") console.log(response.data);
} catch (error) {
  if (error instanceof PriceBellApiError) {
    console.error(`HTTP ${error.status}: ${error.message}`);
  } else {
    throw error;
  }
}
