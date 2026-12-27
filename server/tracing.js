// OpenTelemetry traces, loaded before the server by `npm start`.
// Railway provides the OTEL_* variables on a traced service; without them (local
// runs) nothing is started.

import { NodeSDK } from '@opentelemetry/sdk-node';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http';

if (process.env.OTEL_EXPORTER_OTLP_ENDPOINT) {
  const sdk = new NodeSDK({
    // The SDK reads OTEL_SERVICE_NAME by itself, but not the version.
    resource: resourceFromAttributes({ 'service.version': process.env.OTEL_SERVICE_VERSION }),
    instrumentations: [new HttpInstrumentation()],
  });
  sdk.start();

  // Railway sends SIGTERM when it replaces a deployment. Having a handler disables Node's
  // default exit, and the game loop never ends: without the exit, the old server would
  // keep running. auto-instrumentations-node/register has that flaw, so it is not used.
  // The signal can come twice, from Railway and from npm: the second must not cut the
  // export short. It only gets here because the start script uses "exec": sh, which npm
  // runs it with, does not pass signals on.
  let stopping = false;
  process.on('SIGTERM', async () => {
    if (stopping) return;
    stopping = true;
    const giveUp = new Promise((resolve) => { setTimeout(resolve, 2000); });
    await Promise.race([sdk.shutdown().catch(() => {}), giveUp]);
    process.exit(0);
  });
}
