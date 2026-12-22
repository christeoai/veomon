// Error monitoring for the storefront server.
//
// Set OTEL_EXPORTER_OTLP_ENDPOINT (and OTEL_EXPORTER_OTLP_HEADERS when the
// service needs a token) to send error spans to any OTLP/HTTP endpoint. Every
// server error is also written to the process log as one JSON line, so PM2 and
// the nginx logs stay useful when no collector is configured.
import type { Instrumentation } from "next"

const SERVICE_NAME =
  process.env.OTEL_SERVICE_NAME?.trim() || "veomon-storefront"

const otelEnabled = Boolean(process.env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim())

export async function register() {
  // The instrumentation module also loads for the edge runtime, which cannot
  // start the Node SDK.
  if (process.env.NEXT_RUNTIME !== "nodejs" || !otelEnabled) {
    return
  }

  const { NodeSDK } = await import("@opentelemetry/sdk-node")
  const { OTLPTraceExporter } = await import(
    "@opentelemetry/exporter-trace-otlp-http"
  )

  const sdk = new NodeSDK({
    serviceName: SERVICE_NAME,
    traceExporter: new OTLPTraceExporter(),
  })

  sdk.start()
}

export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context
) => {
  const message = error instanceof Error ? error.message : String(error)
  const stack = error instanceof Error ? error.stack : undefined

  console.error(
    JSON.stringify({
      level: "error",
      event: "request_error",
      service: SERVICE_NAME,
      message,
      stack,
      method: request.method,
      path: request.path,
      routerKind: context.routerKind,
      routePath: context.routePath,
      routeType: context.routeType,
      renderSource: context.renderSource,
    })
  )

  if (!otelEnabled) {
    return
  }

  const { SpanStatusCode, trace } = await import("@opentelemetry/api")
  const span = trace
    .getTracer(SERVICE_NAME)
    .startSpan(`request error: ${request.path}`)

  span.recordException(error as Error)
  span.setStatus({ code: SpanStatusCode.ERROR, message })
  span.setAttribute("http.method", request.method)
  span.setAttribute("http.route", context.routePath)
  span.end()
}
