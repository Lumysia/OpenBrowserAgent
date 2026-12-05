import { languageName } from "../language-name";
import { TOOL_NAME } from "../tool-names";
import type { Messages } from "../i18n";
import type { ChatMessage, QuestionToolQuestion } from "../types";

export type TryRunMetadata = { skillId: string };

export function tryRunOf(
  message: ChatMessage | undefined,
): TryRunMetadata | undefined {
  const value = message?.metadata?.tryRun as
    Partial<TryRunMetadata> | undefined;
  return typeof value?.skillId === "string" && value.skillId
    ? { skillId: value.skillId }
    : undefined;
}

export function tryRunInstruction({
  name,
  tabId,
  replyLanguage,
}: {
  name: string;
  tabId: number;
  replyLanguage: string;
}) {
  return [
    `Try the recorded skill "${name}" (its instructions are below) now: do the task once in tab ${tabId}, following its steps as written.`,
    `First ask the user (${TOOL_NAME.ask}) for the inputs the skill needs, in one question. Never ask for the value of a sensitive input (a password, code or card number): when you reach that field, ask the user to fill it on the page themselves or let the browser fill it, and go on when they say it is done.`,
    `Before a final submit, purchase, send or delete, stop and ask the user to confirm (${TOOL_NAME.ask}). If they do not, stop there. ${TOOL_NAME.act} refuses a step that submits a form until the user chose to submit in an ${TOOL_NAME.ask} question with confirmSubmit set to the ref it names.`,
    `Use the skill's "Check it worked" section, then tell the user briefly how it went and, if the page differed from the skill at some step, which step.`,
    `Reply in ${languageName(replyLanguage)}.`,
  ].join("\n");
}

export function withConfirmSubmitOptions(
  question: QuestionToolQuestion,
  t: Pick<Messages, "teach">,
): QuestionToolQuestion {
  if (!question.confirmSubmit) return question;
  return {
    ...question,
    options: [
      { label: t.teach.tryNow.submit, description: "" },
      { label: t.teach.tryNow.dontSubmit, description: "" },
    ],
    multiple: false,
    custom: false,
  };
}

export function confirmsSubmit(answers: string[], t: Pick<Messages, "teach">) {
  return answers.length === 1 && answers[0] === t.teach.tryNow.submit;
}
