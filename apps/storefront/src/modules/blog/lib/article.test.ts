import { describe, expect, it } from "@jest/globals"
import { estimateReadingTime, getArticleHeadings } from "./article"

describe("blog article helpers", () => {
  it("extracts linked headings, ignores code examples, and disambiguates duplicates", () => {
    const headings = getArticleHeadings(
      [
        "## **Natural [fibre](https://example.com)**",
        "",
        "```md",
        "## Not a section",
        "```",
        "",
        "## Natural fibre",
      ].join("\n")
    )

    expect(headings).toEqual([
      { id: "natural-fibre", title: "Natural fibre" },
      { id: "natural-fibre-2", title: "Natural fibre" },
    ])
  })

  it("estimates at least one minute and rounds up longer articles", () => {
    expect(estimateReadingTime("Short article")).toBe(1)
    expect(estimateReadingTime(Array.from({ length: 201 }, () => "word").join(" "))).toBe(
      2
    )
  })
})
