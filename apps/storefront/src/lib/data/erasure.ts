"use server"

import { sdk } from "@lib/config"

import {
  getAuthHeaders,
  removeAuthToken,
  removeCartId,
  removePendingCustomer,
} from "./cookies"

export type ErasureRequestState =
  | { state: "success"; emailSent: boolean }
  | { state: "error"; error: string }
  | null

export type ErasureConfirmState =
  | { state: "success" }
  | { state: "error"; error: string }
  | null

const messageFor = (error: unknown, fallback: string): string =>
  (error as { message?: string })?.message || fallback

// Asks the backend to send the one-time confirmation link. Nothing is deleted
// at this point: the customer must open the link from their inbox.
export const requestAccountErasure = async (
  _currentState: ErasureRequestState,
  _formData: FormData
): Promise<ErasureRequestState> => {
  const headers = await getAuthHeaders()

  if (!("authorization" in headers)) {
    return {
      state: "error",
      error: "Your session ended. Sign in again to delete your account.",
    }
  }

  try {
    const { erasure_request } = await sdk.client.fetch<{
      erasure_request: { id: string; email_sent: boolean }
    }>("/store/account/erasure", {
      method: "POST",
      headers,
    })

    return { state: "success", emailSent: erasure_request.email_sent }
  } catch (error) {
    return {
      state: "error",
      error: messageFor(
        error,
        "We could not start the deletion. Try again in a moment."
      ),
    }
  }
}

// Completes the deletion with the token from the email. The backend erases the
// data and revokes the sign-in, so the storefront clears its own cookies too.
export const confirmAccountErasure = async (
  _currentState: ErasureConfirmState,
  formData: FormData
): Promise<ErasureConfirmState> => {
  const token = String(formData.get("token") ?? "").trim()

  if (!token) {
    return {
      state: "error",
      error: "This deletion link is invalid or has expired.",
    }
  }

  try {
    await sdk.client.fetch("/store/account/erasure/confirm", {
      method: "POST",
      body: { token },
    })
  } catch (error) {
    return {
      state: "error",
      error: messageFor(
        error,
        "This deletion link is invalid or has expired."
      ),
    }
  }

  await removeAuthToken()
  await removeCartId()
  await removePendingCustomer()

  return { state: "success" }
}
