import { readFile } from "node:fs/promises";
import path from "node:path";

// FEATURES.md lives at the repo root, one level above streaming-client
const FEATURES_PATH = path.join(process.cwd(), "..", "FEATURES.md");

export type FeatureBlock =
  | { type: "heading"; level: number; text: string; id: string }
  | { type: "task"; checked: boolean; text: string; nested: boolean }
  | { type: "bullet"; text: string }
  | { type: "quote"; text: string }
  | { type: "table"; header: string[]; rows: string[][] }
  | { type: "paragraph"; text: string };

export interface ProgressGroup {
  key: string;
  title: string;
  done: number;
  total: number;
  partial: number;
}

export interface FeatureProgress {
  blocks: FeatureBlock[];
  overall: { done: number; total: number; partial: number; percent: number };
  areas: ProgressGroup[];
  priorities: ProgressGroup[];
  updatedAt: Date;
}

const TASK_RE = /^(\s*)- \[( |x|X)\] (.*)$/;
const BULLET_RE = /^\s*[-*] (.*)$/;
const HEADING_RE = /^(#{1,6}) (.*)$/;
// Section headings of the domain checklist: "### 1.1. Xác thực & tài khoản"
const AREA_RE = /^1\.(\d+)\.\s*(.*)$/;
// Priority groups inside §1.10: "**P1 — Lõi streaming (...)**"
const PRIORITY_RE = /^\*\*(P\d) — (.*)\*\*$/;

const slugify = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const splitRow = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim());

const isPartial = (text: string) => /một phần/i.test(text);

export const percentOf = (done: number, total: number) =>
  total === 0 ? 0 : Math.round((done / total) * 1000) / 10;

export function parseFeatures(markdown: string) {
  const lines = markdown.split(/\r?\n/);
  const blocks: FeatureBlock[] = [];
  const areas: ProgressGroup[] = [];
  const priorities: ProgressGroup[] = [];

  // Group that the next checkbox counts toward
  let currentGroup: ProgressGroup | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;

    const heading = line.match(HEADING_RE);
    if (heading) {
      const text = heading[2].trim();
      blocks.push({
        type: "heading",
        level: heading[1].length,
        text,
        id: slugify(text),
      });

      currentGroup = null;
      const area = text.match(AREA_RE);
      // §1.1–§1.8 are the domain checklist; §1.10 repeats the same items by priority
      if (area && Number(area[1]) <= 8) {
        currentGroup = {
          key: `1.${area[1]}`,
          title: area[2],
          done: 0,
          total: 0,
          partial: 0,
        };
        areas.push(currentGroup);
      }
      continue;
    }

    const priority = line.trim().match(PRIORITY_RE);
    if (priority) {
      blocks.push({ type: "paragraph", text: line.trim() });
      currentGroup = {
        key: priority[1],
        title: priority[2],
        done: 0,
        total: 0,
        partial: 0,
      };
      priorities.push(currentGroup);
      continue;
    }

    const task = line.match(TASK_RE);
    if (task) {
      const checked = task[2].toLowerCase() === "x";
      // §1.10 lists sub-tasks indented under a bold "P1.1 …" bullet
      blocks.push({
        type: "task",
        checked,
        text: task[3],
        nested: task[1].length > 0,
      });
      if (currentGroup) {
        currentGroup.total++;
        if (checked) currentGroup.done++;
        else if (isPartial(task[3])) currentGroup.partial++;
      }
      continue;
    }

    // P0 lists finished work as plain bullets: count them as done
    const bullet = line.match(BULLET_RE);
    if (bullet) {
      blocks.push({ type: "bullet", text: bullet[1] });
      if (currentGroup?.key === "P0") {
        currentGroup.total++;
        currentGroup.done++;
      }
      continue;
    }

    if (line.startsWith(">")) {
      blocks.push({ type: "quote", text: line.replace(/^>\s?/, "") });
      continue;
    }

    if (line.trim().startsWith("|")) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i]);
        i++;
      }
      i--;
      const [header, , ...rows] = tableLines.map(splitRow);
      blocks.push({ type: "table", header, rows });
      continue;
    }

    blocks.push({ type: "paragraph", text: line.trim() });
  }

  const done = areas.reduce((sum, g) => sum + g.done, 0);
  const total = areas.reduce((sum, g) => sum + g.total, 0);
  const partial = areas.reduce((sum, g) => sum + g.partial, 0);

  return {
    blocks,
    areas,
    priorities,
    overall: { done, total, partial, percent: percentOf(done, total) },
  };
}

export async function getFeatureProgress(): Promise<FeatureProgress> {
  const markdown = await readFile(FEATURES_PATH, "utf8");
  return { ...parseFeatures(markdown), updatedAt: new Date() };
}
