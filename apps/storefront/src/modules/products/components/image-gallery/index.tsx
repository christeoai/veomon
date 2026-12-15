"use client"

import { HttpTypes } from "@medusajs/types"
import { Container } from "@modules/common/components/ui"
import Image from "next/image"
import { useEffect, useRef, useState } from "react"

type ImageGalleryProps = {
  images: HttpTypes.StoreProductImage[]
}

const ImageGallery = ({ images }: ImageGalleryProps) => {
  const galleryRef = useRef<HTMLDivElement>(null)
  const [currentIndex, setCurrentIndex] = useState(0)

  useEffect(() => {
    galleryRef.current?.scrollTo({ left: 0 })
  }, [images])

  const scrollToImage = (index: number) => {
    galleryRef.current?.scrollTo({
      left: index * galleryRef.current.clientWidth,
      behavior: "smooth",
    })
  }

  const handleScroll = () => {
    if (!galleryRef.current || galleryRef.current.clientWidth === 0) {
      return
    }

    setCurrentIndex(
      Math.round(galleryRef.current.scrollLeft / galleryRef.current.clientWidth)
    )
  }

  return (
    <div className="relative small:mx-16">
      <div
        ref={galleryRef}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto scroll-smooth"
        onScroll={handleScroll}
        role="region"
        aria-label="Product images"
        aria-roledescription="carousel"
        tabIndex={0}
      >
        {images.map((image, index) => {
          return (
            <div
              key={image.id}
              className="w-full flex-none snap-center"
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${images.length}`}
            >
              <Container
                className="relative aspect-[29/34] w-full overflow-hidden bg-ui-bg-subtle"
                id={image.id}
              >
                {!!image.url && (
                  <Image
                    src={image.url}
                    priority={index === 0}
                    className="absolute inset-0 rounded-rounded"
                    alt={`Product image ${index + 1}`}
                    fill
                    sizes="(max-width: 576px) 280px, (max-width: 768px) 360px, (max-width: 992px) 480px, 800px"
                    style={{
                      objectFit: "cover",
                    }}
                  />
                )}
              </Container>
            </div>
          )
        })}
      </div>
      {images.length > 1 && (
        <>
          <button
            type="button"
            className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ui-fg-base shadow-md transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
            onClick={() => scrollToImage(currentIndex - 1)}
            disabled={currentIndex === 0}
            aria-label="Previous product image"
          >
            <span aria-hidden="true">&larr;</span>
          </button>
          <button
            type="button"
            className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-ui-fg-base shadow-md transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
            onClick={() => scrollToImage(currentIndex + 1)}
            disabled={currentIndex === images.length - 1}
            aria-label="Next product image"
          >
            <span aria-hidden="true">&rarr;</span>
          </button>
          <div
            className="mt-4 flex justify-center gap-2"
            role="group"
            aria-label="Choose product image"
          >
            {images.map((image, index) => (
              <button
                key={image.id}
                type="button"
                className={`h-2.5 w-2.5 rounded-full transition-colors ${
                  currentIndex === index
                    ? "bg-ui-fg-base"
                    : "bg-ui-fg-muted hover:bg-ui-fg-subtle"
                }`}
                onClick={() => scrollToImage(index)}
                aria-label={`Go to product image ${index + 1}`}
                aria-current={currentIndex === index ? "true" : undefined}
              />
            ))}
          </div>
          <span className="sr-only" aria-live="polite" aria-atomic="true">
            Image {currentIndex + 1} of {images.length}
          </span>
        </>
      )}
    </div>
  )
}

export default ImageGallery
