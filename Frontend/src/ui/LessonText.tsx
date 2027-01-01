import { Fragment, memo } from "react";
import type { Block, LessonPage } from "../lib/types";

const LOST = "\ufffc";

/** Textbook text. A formula the source lost is shown as a pointer to the page. */
function Rich({ text, page }: { text: string; page: number }) {
  if (!text.includes(LOST)) return <>{text}</>;
  return (
    <>
      {text.split(LOST).map((part, index) => (
        <Fragment key={index}>
          {index > 0 && <span className="lost" title="The layout of this formula is missing from the digital text.">formula, see page {page}</span>}
          {part}
        </Fragment>
      ))}
    </>
  );
}

function BlockView({ block, page }: { block: Block; page: number }) {
  const text = block.text ?? "";
  switch (block.type) {
    case "heading": {
      const Tag = (block.number?.split(".").length ?? 0) > 2 ? "h3" : "h2";
      return (
        <Tag id={block.topic_key}>
          {block.number && <span className="num">{block.number}</span>}
          {text}
        </Tag>
      );
    }
    case "subheading":
      return <h4>{text}</h4>;
    case "label":
      return <p className="lbl">{text}</p>;
    case "list":
      return (
        <ul>
          {block.items?.map((item, index) => (
            <li key={index}>
              <span>{item.marker}</span>
              <span><Rich text={item.text} page={page} /></span>
            </li>
          ))}
        </ul>
      );
    case "equation":
      return <div className="eq">{block.items?.map((item, index) => <div key={index}><Rich text={item.text} page={page} /></div>)}</div>;
    case "caption":
      return <div className="fig">{text}<small>{text.startsWith("Table") ? "Table" : "Figure"} on page {page} of the textbook</small></div>;
    case "labels":
      return <div className="fig"><small>Labels in the picture on page {page}</small>{block.items?.map((item) => item.text).join(" · ")}</div>;
    case "table":
      return (
        <div className="tblwrap">
          <table className="tbl">
            <caption className="small muted" style={{ textAlign: "left", paddingBottom: 6 }}>{text}</caption>
            <thead><tr>{block.rows?.[0].map((cell, index) => <th key={index} scope="col">{cell}</th>)}</tr></thead>
            <tbody>{block.rows?.slice(1).map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    default:
      return <p><Rich text={text} page={page} /></p>;
  }
}

export const LessonText = memo(function LessonText({ pages }: { pages: LessonPage[] }) {
  return (
    <div className="prose">
      {pages.map((item) => (
        <section key={item.page} className="leaf" id={`page-${item.page}`} data-page={item.page} aria-label={`Page ${item.page}`}>
          <span className="pg">Page {item.page}</span>
          {item.blocks.map((block, index) => <BlockView key={index} block={block} page={item.page} />)}
        </section>
      ))}
    </div>
  );
});
