/**
 * The mailer plugin ships its built code without declarations, so the project
 * declares the exports it calls: the workflow that resolves an event mapping,
 * hydrates the entity for the event and sends the email, plus the entity
 * hydration it reuses for the greeting name.
 */
declare module "@sam-ael/medusa-plugin-mailer/workflows" {
  import type { MedusaContainer } from "@medusajs/framework"

  type SendEventEmailsInput = {
    event_name: string
    event_data: Record<string, unknown>
  }

  type SendEventEmailsOutput = {
    sent: number
    skipped: number
  }

  export const sendEventEmailsWorkflow: (container: MedusaContainer) => {
    run: (options: { input: SendEventEmailsInput }) => Promise<{
      result: SendEventEmailsOutput
      errors?: unknown
    }>
  }
}

declare module "@sam-ael/medusa-plugin-mailer/shared/mailer-runtime" {
  export function fetchEntityData(
    data: Record<string, unknown>,
    eventName: string,
    query: unknown,
    logger: { warn: (message: string) => void }
  ): Promise<Record<string, unknown>>
}
