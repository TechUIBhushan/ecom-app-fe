import { NgOpenApiGen } from 'ng-openapi-gen';

const input = process.env.OPENAPI_URL ?? 'http://localhost:3000/openapi.json';
const response = await fetch(input);
if (!response.ok) throw new Error('Failed to load OpenAPI: ' + response.status);
const spec = await response.json();

// Publish only operations with documented result types used in this phase.
const schemas = {};
const paths = {};
for (const [path, methods] of Object.entries(spec.paths)) {
  const system = path === '/health' || path === '/ready';
  const auth =
    path.startsWith('/auth/') && methods.post?.responses['2XX'] === undefined && methods.post;
  const catalog = [
    '/products',
    '/products/{id}',
    '/stores',
    '/stores/{storeId}',
    '/categories',
    '/brands',
  ].includes(path);
  for (const [method, operation] of Object.entries(methods)) {
    const checkout =
      !!operation.operationId &&
      /^(\/cart|\/checkout|\/orders$|\/payments|\/users\/me\/addresses$)/.test(path);
    if (!checkout && !((system || catalog) && method === 'get') && !(auth && method === 'post'))
      continue;
    const name = path
      .replace(/^\/auth/, '')
      .replace(/\/{\w+}/, '/by-id')
      .replace('2fa', 'two-factor')
      .replace(/[-/](.)/g, (_, initial) => initial.toUpperCase());
    const operationId = checkout ? operation.operationId : method + name;
    const model =
      (checkout ? operationId[0].toUpperCase() + operationId.slice(1) : name) + 'Response';
    const results = Object.entries(operation.responses).filter(([status]) =>
      /^2\d\d$/.test(status),
    );
    if (!results.length) throw new Error('Missing response contract for ' + path);
    if (!operation.responses[204]) {
      // The Angular generator only uses the first success response. Preserve login's 202 challenge.
      const variants = results.map(([, value]) => value.content['application/json'].schema);
      schemas[model] = variants.length === 1 ? variants[0] : { oneOf: variants };
      results[0][1].content['application/json'].schema = { $ref: '#/components/schemas/' + model };
    }
    operation.operationId = operationId;
    operation.tags = [checkout ? 'checkout' : catalog ? 'catalog' : system ? 'system' : 'auth'];
    (paths[path] ??= {})[method] = operation;
  }
}
if (!paths['/auth/login'] || !paths['/products'] || !paths['/cart'])
  throw new Error('The API must expose authentication, catalog and checkout schemas');
spec.paths = paths;
spec.components.schemas = schemas;
new NgOpenApiGen(spec, {
  input,
  output: 'src/app/core/generated',
  promises: false,
  services: true,
  apiService: false,
}).generate();
