import ReactMarkdown from "react-markdown"

const Markdown = ({ content }: { content: string }) => {
  return (
    <div className="flex flex-col gap-y-4 text-ui-fg-base">
      <ReactMarkdown
        components={{
          h1: ({ children }) => (
            <h1 className="txt-compact-xlarge-plus mt-8 first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="txt-compact-large-plus mt-8 first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="txt-compact-medium-plus mt-6 first:mt-0">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p className="txt-medium text-ui-fg-subtle leading-7">{children}</p>
          ),
          a: ({ children, href }) => (
            <a
              href={href}
              className="text-ui-fg-interactive underline underline-offset-4"
              target={href?.startsWith("http") ? "_blank" : undefined}
              rel={href?.startsWith("http") ? "noreferrer" : undefined}
            >
              {children}
            </a>
          ),
          strong: ({ children }) => (
            <strong className="font-semibold text-ui-fg-base">{children}</strong>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-6 flex flex-col gap-y-2 txt-medium text-ui-fg-subtle">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-6 flex flex-col gap-y-2 txt-medium text-ui-fg-subtle">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-7">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-ui-border-interactive pl-4 italic text-ui-fg-subtle">
              {children}
            </blockquote>
          ),
          code: ({ children }) => (
            <code className="rounded bg-ui-bg-subtle px-1.5 py-0.5 font-mono text-sm">
              {children}
            </code>
          ),
          pre: ({ children }) => (
            <pre className="overflow-x-auto rounded-large bg-ui-bg-subtle p-4 font-mono text-sm">
              {children}
            </pre>
          ),
          hr: () => <hr className="my-8 border-ui-border-base" />,
          img: ({ src, alt }) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={typeof src === "string" ? src : undefined}
              alt={alt ?? ""}
              className="w-full rounded-large"
            />
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}

export default Markdown
