// Run in a fresh Node process against the actual compiled upstream modules.
// Construct genuine optional clients without performing any external requests.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(import.meta.url);
const serverRequire = createRequire(resolve('build/upstream/packages/twenty-server/package.json'));
const unregister = serverRequire('tsconfig-paths').register({
  baseUrl: resolve('build/upstream/packages/twenty-server/dist'), paths: { 'src/*': ['src/*'] },
});
const base = resolve('build/upstream/packages/twenty-server/dist/src/engine/core-modules');
process.env.TWENTY_ASSET_DIR = resolve('vendor/twenty/assets');
const loaded = name => Object.keys(require.cache).some(path => path.includes(`/node_modules/${name}/`));
try {
  for (const name of ['@aws-sdk/client-s3', '@aws-sdk/client-lambda', '@aws-sdk/credential-providers', '@langchain/openai', 'langfuse-langchain']) assert.equal(loaded(name), false);
  const { FileStorageModule } = require(resolve(base, 'file-storage/file-storage.module.js'));
  const { ServerlessModule } = require(resolve(base, 'serverless/serverless.module.js'));
  const { LLMChatModelModule } = require(resolve(base, 'llm-chat-model/llm-chat-model.module.js'));
  const { fileStorageModuleFactory } = require(resolve(base, 'file-storage/file-storage.module-factory.js'));
  const { serverlessModuleFactory } = require(resolve(base, 'serverless/serverless-module.factory.js'));
  const local = await fileStorageModuleFactory({ get: name => ({ STORAGE_TYPE: 'local', STORAGE_LOCAL_PATH: '/tmp/unused-twenty-qa' })[name] });
  const storage = FileStorageModule.forRoot(local).providers.find(provider => provider.useValue)?.useValue;
  assert.equal(storage.constructor.name, 'LocalDriver');
  const serverlessConfig = await serverlessModuleFactory({ get: () => 'local' }, {});
  const serverless = await ServerlessModule.forRootAsync({ useFactory: async () => serverlessConfig }).providers.find(provider => provider.useFactory).useFactory();
  assert.equal(serverless.constructor.name, 'LocalDriver');
  assert.equal(LLMChatModelModule.forRoot({ useFactory: () => ({ type: 'disabled' }) }).providers.find(provider => provider.useFactory).useFactory(), undefined);
  for (const name of ['@aws-sdk/client-s3', '@aws-sdk/client-lambda', '@aws-sdk/credential-providers', '@langchain/openai']) assert.equal(loaded(name), false, `Inactive remote driver loaded ${name}`);
  const remote = FileStorageModule.forRoot({ type: 's3', options: { bucketName: 'synthetic-unused-bucket', region: 'us-east-1', credentials: { accessKeyId: 'synthetic', secretAccessKey: 'synthetic' } } }).providers.find(provider => provider.useValue)?.useValue;
  assert.equal(remote.constructor.name, 'S3Driver');
  assert.equal(loaded('@aws-sdk/client-s3'), true, 'Real selected S3 client must still load.');
  const lambda = await ServerlessModule.forRootAsync({ useFactory: async () => ({ type: 'lambda', options: { region: 'us-east-1', credentials: { accessKeyId: 'synthetic', secretAccessKey: 'synthetic' }, role: 'synthetic-unused-role', fileStorageService: {} } }) }).providers.find(provider => provider.useFactory).useFactory();
  assert.equal(lambda.constructor.name, 'LambdaDriver');
  assert.equal(loaded('@aws-sdk/client-lambda'), true);
  console.log('PASS compiled optional providers: local factories avoid inactive SDKs; selected S3/Lambda factories construct genuine clients, without network requests.');
} finally { unregister(); }
