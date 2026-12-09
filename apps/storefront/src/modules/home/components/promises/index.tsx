import { HOME_PROMISES } from "../../content"

const Promises = () => {
  return (
    <section className="border-b border-ui-border-base">
      <ul className="content-container grid grid-cols-1 small:grid-cols-4 divide-y small:divide-y-0 small:divide-x divide-ui-border-base">
        {HOME_PROMISES.map((promise) => (
          <li
            key={promise.title}
            className="py-6 small:py-10 flex flex-col gap-y-1 small:px-6 small:first:pl-0 small:last:pr-0"
          >
            <span className="txt-compact-small-plus uppercase tracking-[0.12em] text-ui-fg-base">
              {promise.title}
            </span>
            <span className="txt-compact-small text-ui-fg-subtle">
              {promise.caption}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default Promises
