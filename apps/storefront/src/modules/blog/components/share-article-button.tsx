"use client"

import { useState } from "react"

const ShareArticleButton = ({ title }: { title: string }) => {
  const [message, setMessage] = useState("")

  const shareArticle = async () => {
    const url = window.location.href

    try {
      if (navigator.share) {
        await navigator.share({ title, url })
        setMessage("Article shared.")
        return
      }

      if (!navigator.clipboard?.writeText) {
        throw new Error("Sharing is not available in this browser.")
      }

      await navigator.clipboard.writeText(url)
      setMessage("Link copied.")
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return
      }

      setMessage(
        error instanceof Error ? error.message : "Could not share this article."
      )
    }
  }

  return (
    <div className="flex flex-col items-start gap-y-1">
      <button
        type="button"
        onClick={shareArticle}
        className="min-h-11 text-small-regular text-ui-fg-subtle underline underline-offset-4 hover:text-ui-fg-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ui-border-interactive"
      >
        Share article
      </button>
      <span className="sr-only" aria-live="polite">
        {message}
      </span>
    </div>
  )
}

export default ShareArticleButton
