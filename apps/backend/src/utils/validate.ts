import { RouteOptions } from 'fastify';
import { ZodTypeAny } from 'zod';

const PARTS = ['body', 'params', 'query'] as const;

/** onRoute hook: turns a Zod `{ body, params, query }` schema into a preHandler. */
export function useZodValidation(route: RouteOptions) {
  const schema = route.schema as unknown as ZodTypeAny | undefined;
  if (!schema || typeof schema.safeParse !== 'function') return;

  delete route.schema;
  route.config = { ...route.config, zod: schema } as RouteOptions['config'];
  const validate = async (request: any, reply: any) => {
    const result = schema.safeParse({ body: request.body, params: request.params, query: request.query });
    if (!result.success) {
      const issue = result.error.issues[0];
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: `${issue.path.join('.')}: ${issue.message}`,
      });
    }
    for (const part of PARTS) {
      const value = (result.data as Record<string, unknown>)[part];
      if (value !== undefined) request[part] = value;
    }
  };

  // Runs after authentication, so anonymous callers get 401 before field errors.
  route.preHandler = [route.preHandler ?? []].flat().concat(validate) as RouteOptions['preHandler'];
}

type Part<T, K extends string> = K extends keyof T ? NonNullable<T[K]> : unknown;

/** Route generic for a Zod `{ body, params, query }` schema, so handlers are typed from it. */
export type Input<S extends ZodTypeAny> = {
  Body: Part<S['_output'], 'body'>;
  Params: Part<S['_output'], 'params'>;
  Querystring: Part<S['_output'], 'query'>;
};
