/**
 * The same stored file can be referenced with a different host (localhost vs
 * 127.0.0.1), so compare image URLs by path alone.
 */
export const imagePath = (url: string) => {
  try {
    return new URL(url).pathname
  } catch {
    return url
  }
}
