import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  getFeatureProgress,
  percentOf,
  type FeatureBlock,
  type ProgressGroup,
} from "@/lib/feature-progress";

// Read FEATURES.md on every request so edits show up after a refresh
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Tiến độ tính năng — Clib",
};

const INLINE_RE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|\b_[^_]+_\b)/g;

function renderInline(text: string): ReactNode[] {
  return text.split(INLINE_RE).map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.85em] text-slate-700"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      // Relative links point at repo files that are not served by the app
      return /^https?:\/\//.test(link[2]) ? (
        <a
          key={idx}
          href={link[2]}
          target="_blank"
          rel="noreferrer"
          className="text-indigo-600 underline underline-offset-2"
        >
          {link[1]}
        </a>
      ) : (
        <span key={idx} className="underline decoration-dotted">
          {link[1]}
        </span>
      );
    }
    if (/^_[^_]+_$/.test(part)) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

function ProgressBar({
  done,
  partial = 0,
  total,
}: {
  done: number;
  partial?: number;
  total: number;
}) {
  const donePct = total ? (done / total) * 100 : 0;
  const partialPct = total ? (partial / total) * 100 : 0;
  return (
    <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <div className="bg-emerald-500" style={{ width: `${donePct}%` }} />
      <div className="bg-amber-300" style={{ width: `${partialPct}%` }} />
    </div>
  );
}

function GroupRow({ group }: { group: ProgressGroup }) {
  return (
    <li className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 truncate text-slate-700">
          <span className="mr-1.5 font-mono text-xs text-slate-400">
            {group.key}
          </span>
          {group.title}
        </span>
        <span className="shrink-0 text-slate-500 tabular-nums">
          {group.done}/{group.total} ·{" "}
          <span className="font-semibold text-slate-800">
            {percentOf(group.done, group.total)}%
          </span>
        </span>
      </div>
      <ProgressBar
        done={group.done}
        partial={group.partial}
        total={group.total}
      />
    </li>
  );
}

function Block({ block }: { block: FeatureBlock }) {
  switch (block.type) {
    case "heading": {
      const styles: Record<number, string> = {
        1: "text-2xl font-bold",
        2: "mt-10 border-b border-slate-200 pb-2 text-xl font-bold",
        3: "mt-7 text-lg font-semibold",
      };
      return (
        <h2
          id={block.id}
          className={`scroll-mt-6 text-slate-900 ${styles[block.level] ?? "mt-4 font-semibold"}`}
        >
          {renderInline(block.text)}
        </h2>
      );
    }
    case "task":
      return (
        <div
          className={`flex items-start gap-2.5 py-1 text-sm ${block.nested ? "pl-6" : ""}`}
        >
          <span
            aria-hidden
            className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold ${
              block.checked
                ? "border-emerald-500 bg-emerald-500 text-white"
                : "border-slate-300 bg-white"
            }`}
          >
            {block.checked && "✓"}
          </span>
          <span className={block.checked ? "text-slate-500" : "text-slate-800"}>
            {renderInline(block.text)}
          </span>
        </div>
      );
    case "bullet":
      return (
        <div className="flex gap-2.5 py-0.5 pl-1 text-sm text-slate-700">
          <span className="text-slate-400">•</span>
          <span>{renderInline(block.text)}</span>
        </div>
      );
    case "quote":
      return (
        <blockquote className="my-3 border-l-4 border-indigo-200 bg-indigo-50/60 px-4 py-2 text-sm text-slate-700">
          {renderInline(block.text)}
        </blockquote>
      );
    case "table":
      return (
        <div className="my-3 overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                {block.header.map((cell, idx) => (
                  <th key={idx} className="px-3 py-2 font-semibold">
                    {renderInline(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {block.rows.map((row, rowIdx) => (
                <tr key={rowIdx}>
                  {row.map((cell, idx) => (
                    <td
                      key={idx}
                      className="px-3 py-2 align-top text-slate-700"
                    >
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "paragraph":
      return (
        <p className="my-2 text-sm leading-relaxed text-slate-700">
          {renderInline(block.text)}
        </p>
      );
  }
}

export default async function TaskPage() {
  const { blocks, overall, areas, priorities, updatedAt } =
    await getFeatureProgress();
  const toc = blocks.filter(
    (b): b is Extract<FeatureBlock, { type: "heading" }> =>
      b.type === "heading" && b.level <= 3 && b.level > 1,
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <header className="mb-6">
          <p className="text-sm font-medium text-indigo-600">Clib</p>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Tiến độ tính năng
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Đọc trực tiếp từ FEATURES.md · cập nhật lúc{" "}
            {updatedAt.toLocaleString("vi-VN", {
              timeZone: "Asia/Ho_Chi_Minh",
            })}
          </p>
        </header>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
            <p className="text-sm font-medium text-slate-500">
              Tiến độ tổng thể
            </p>
            <p className="mt-2 text-5xl font-bold text-slate-900 tabular-nums">
              {overall.percent}%
            </p>
            <div className="mt-4">
              <ProgressBar
                done={overall.done}
                partial={overall.partial}
                total={overall.total}
              />
            </div>
            <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
              {[
                ["Đã xong", overall.done, "text-emerald-600"],
                ["Một phần", overall.partial, "text-amber-500"],
                [
                  "Còn lại",
                  overall.total - overall.done - overall.partial,
                  "text-slate-700",
                ],
              ].map(([label, value, color]) => (
                <div key={label} className="rounded-xl bg-slate-50 py-3">
                  <dd className={`text-xl font-bold tabular-nums ${color}`}>
                    {value}
                  </dd>
                  <dt className="text-xs text-slate-500">{label}</dt>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs leading-relaxed text-slate-400">
              Tính trên {overall.total} mục checklist ở §1.1–§1.8. Mục &quot;Một
              phần&quot; chưa được tính là xong.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
              <h2 className="mb-4 font-semibold text-slate-900">
                Theo lĩnh vực
              </h2>
              <ul className="space-y-3.5">
                {areas.map((group) => (
                  <GroupRow key={group.key} group={group} />
                ))}
              </ul>
            </div>
            <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
              <h2 className="mb-4 font-semibold text-slate-900">
                Theo ưu tiên
              </h2>
              <ul className="space-y-3.5">
                {priorities.map((group) => (
                  <GroupRow key={group.key} group={group} />
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
          <nav className="hidden lg:block">
            <div className="sticky top-6 space-y-1 text-sm">
              <p className="mb-2 font-semibold text-slate-900">Mục lục</p>
              {toc.map((heading) => (
                <a
                  key={heading.id}
                  href={`#${heading.id}`}
                  className={`block truncate text-slate-500 hover:text-indigo-600 ${
                    heading.level === 3 ? "pl-3" : "font-medium"
                  }`}
                >
                  {heading.text}
                </a>
              ))}
            </div>
          </nav>

          <article className="min-w-0 rounded-2xl bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-8">
            {blocks.map((block, idx) => (
              <Block key={idx} block={block} />
            ))}
          </article>
        </section>
      </div>
    </div>
  );
}
