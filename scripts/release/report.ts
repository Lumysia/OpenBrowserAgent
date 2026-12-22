import { dryRun, gh, ghJson, say } from "./shell.ts";

const ISSUE = "Release needs attention";

export class Held extends Error {}

type Issue = {
  number: number;
  state: "OPEN" | "CLOSED";
  title: string;
  body: string;
  comments: { body: string }[];
};
const issues = () =>
  ghJson<Issue[]>(
    "issue",
    "list",
    "--state",
    "all",
    "--limit",
    "200",
    "--json",
    "number,state,title,body,comments",
  ).filter((issue) => issue.title === ISSUE);

const said = (issue: Issue, text: string) =>
  [issue.body, ...issue.comments.map((comment) => comment.body)].some((body) =>
    body.replaceAll("\r", "").includes(text),
  );

export function raise(message: string) {
  const open = issues().find((issue) => issue.state === "OPEN");
  if (!open) gh("issue", "create", "--title", ISSUE, "--body", message);
  else if (!said(open, message))
    gh("issue", "comment", String(open.number), "--body", message);
}

export function resolve(note: string) {
  const open = issues().find((issue) => issue.state === "OPEN");
  if (open) gh("issue", "close", String(open.number), "--comment", note);
}

export function hold(message: string) {
  if (dryRun) return say(`Would hold and report:\n${message}`);
  raise(message);
  say(message);
  throw new Held(message);
}

export const dealtWith = (text: string) =>
  issues().some((issue) => issue.state === "CLOSED" && said(issue, text));
