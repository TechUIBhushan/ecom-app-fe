import { NgOpenApiGen } from 'ng-openapi-gen';

const input = process.env.OPENAPI_URL ?? 'http://localhost:3000/openapi.json';
const response = await fetch(input);
if (!response.ok) throw new Error('Failed to load OpenAPI: ' + response.status);
const spec = await response.json();

// Publish only operations with documented result types used in this phase.
const schemas = {};
const paths = {};
for (const path of ['/health', '/ready']) {
  const operation = spec.paths[path].get;
  const content = operation.responses[200]?.content?.['application/json'];
  if (!content?.schema) throw new Error('Missing response contract for ' + path);
  const name = path[1].toUpperCase() + path.slice(2);
  const model = name + 'Response';
  schemas[model] = content.schema;
  content.schema = { $ref: '#/components/schemas/' + model };
  operation.operationId = 'get' + name;
  operation.tags = ['system'];
  paths[path] = { get: operation };
}
spec.paths = paths;
spec.components.schemas = schemas;
new NgOpenApiGen(spec, {
  input,
  output: 'src/app/core/generated',
  promises: false,
  services: true,
  apiService: false,
}).generate();
