import type { RawResponse } from "./types.js";

export class PriceBellError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** The client configuration is missing or unusable. */
export class PriceBellConfigurationError extends PriceBellError {}

/** A request value cannot be represented safely on the wire. */
export class PriceBellSerializationError extends PriceBellError {
  readonly param: string | undefined;

  constructor(message: string, param?: string, options?: ErrorOptions) {
    super(message, options);
    this.param = param;
  }
}

/** The request failed before a complete HTTP response was received. */
export class PriceBellTransportError extends PriceBellError {
  constructor(message: string, cause: unknown) {
    super(message, { cause });
  }
}

/** PriceBell returned a non-success HTTP status. */
export class PriceBellApiError extends PriceBellError {
  readonly status: number;
  readonly errorMessage: string | undefined;
  /** The API's `error.code` (`rate_limited`, `api_limit`, `invalid_product`…). */
  readonly errorCode: string | undefined;
  readonly responseBody: unknown;
  readonly rawResponse: RawResponse;

  constructor(args: {
    rawResponse: RawResponse;
    responseBody?: unknown;
    errorMessage?: string;
    errorCode?: string;
  }) {
    super(
      args.errorMessage ??
        `PriceBell API request failed with status ${args.rawResponse.status}.`,
    );
    this.status = args.rawResponse.status;
    this.errorMessage = args.errorMessage;
    this.errorCode = args.errorCode;
    this.responseBody = args.responseBody;
    this.rawResponse = args.rawResponse;
  }
}

/** A successful response could not be decoded as the documented representation. */
export class PriceBellResponseDecodingError extends PriceBellError {
  readonly rawResponse: RawResponse;

  constructor(message: string, rawResponse: RawResponse, cause?: unknown) {
    super(message, cause === undefined ? undefined : { cause });
    this.rawResponse = rawResponse;
  }
}
