import { PriceBellClient } from "@pricebell/sdk";

const client = new PriceBellClient({ apiKey: process.env.PRICEBELL_API_KEY });

const response = await client.searchGoogleShopping({ query: "airpods pro 2" });
console.log(JSON.stringify(response.data, null, 2));
