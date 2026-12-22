// Error monitoring and tracing with OpenTelemetry.
//
// Set OTEL_EXPORTER_OTLP_ENDPOINT to send spans to any OTLP/HTTP endpoint (a
// collector, Sentry, Grafana Tempo, Honeycomb, ...). OTEL_EXPORTER_OTLP_HEADERS
// carries the auth header of the service. Without an endpoint, and without
// OTEL_TRACES_EXPORTER=console, instrumentation stays off.
//
// Failed requests and failed workflow steps are reported as error spans.
// Refer to the docs: https://docs.medusajs.com/learn/debugging-and-testing/instrumentation
import { registerOtel } from "@medusajs/medusa"
import {
  BatchSpanProcessor,
  ConsoleSpanExporter,
} from "@medusajs/framework/opentelemetry/sdk-trace"
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http"
import { HttpInstrumentation } from "@opentelemetry/instrumentation-http"

const SERVICE_NAME = process.env.OTEL_SERVICE_NAME?.trim() || "veomon-backend"

export function register() {
  // Jest boots this file for every test file; keep its traces out of the run.
  if (process.env.NODE_ENV === "test") {
    return
  }

  const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim()
  const useConsoleExporter = process.env.OTEL_TRACES_EXPORTER === "console"

  if (!endpoint && !useConsoleExporter) {
    return
  }

  // OTLPTraceExporter reads OTEL_EXPORTER_OTLP_ENDPOINT, its headers and the
  // timeout from the environment.
  const exporter = endpoint
    ? new OTLPTraceExporter()
    : new ConsoleSpanExporter()

  registerOtel({
    serviceName: SERVICE_NAME,
    exporter,
    // registerOtel defaults to a SimpleSpanProcessor, which exports every span
    // as soon as it ends and so adds latency to each request. Batch instead.
    spanProcessors: [new BatchSpanProcessor({ exporter })],
    // One span per HTTP request, whatever route serves it. This keeps failed
    // requests visible even when the route-level helper does not apply.
    instrumentations: [new HttpInstrumentation()],
    instrument: {
      query: true,
      workflows: true,
      db: true,
      cache: true,
    },
  })
}
