import type { components, paths } from "./schema";

// Helpers over the generated OpenAPI types (npm run api:types regenerates them).
type JsonBody<T> = T extends { content: { "application/json": infer B } } ? B : never;
type Ok<R> = R extends { 200: infer O } ? O : R extends { 201: infer O } ? O : never;

/** The unwrapped `data` of a successful (200/201) response. */
export type Data<P extends keyof paths, M extends keyof paths[P]> =
  paths[P][M] extends { responses: infer R }
    ? JsonBody<Ok<R>> extends { data: infer D }
      ? D
      : never
    : never;

/** The JSON request body. */
export type Body<P extends keyof paths, M extends keyof paths[P]> =
  paths[P][M] extends { requestBody?: { content: { "application/json": infer B } } }
    ? B
    : never;

/** The query-string parameters. */
export type Query<P extends keyof paths, M extends keyof paths[P]> =
  paths[P][M] extends { parameters: { query?: infer Q } } ? NonNullable<Q> : never;

export type Schemas = components["schemas"];
