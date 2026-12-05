# Skills

A skill is a set of instructions for one kind of task, such as filling in a form or tidying your tabs. OpenBrowserAgent comes with built-in skills, and you can write your own.

## Using a skill

There are three ways:

- **Let the agent choose.** Skills set to Auto are used on their own when your request fits, for example "fill in this form with my details" or "tidy up my tabs".
- **Type `/` in the side panel.** At the start of a message, `/` lists your skills. Keep typing to filter, use the arrow keys and Enter (or click) to pick one, then type your request. You can also type the whole thing, such as `/tidy-tabs close the duplicates`.
- **Use "+" → Skills** in the message box and pick one or more skills for the next message.

A skill you pick is used for that message.

## Built-in skills

| Skill                          | What it does                                                                                               |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `fill-form`                    | Fills in a form from details you give and checks every field. It submits only when you ask it to.          |
| `tidy-tabs`                    | Closes duplicate tabs and groups related ones. It asks before closing tabs unless you told it to go ahead. |
| `openbrowseragent-help`        | Answers questions about using and setting up OpenBrowserAgent, based on this documentation.                |
| `skill-creator`                | Creates or improves skills, including "save what we just did as a skill".                                  |
| `local-execution-bridge-setup` | Walks you through setting up the local execution bridge so the agent can run commands on your computer.    |
| `explain`                      | Explains selected text so that a non-expert understands it.                                                |
| `improve-writing`              | Makes selected text clearer and more fluent without changing its meaning.                                  |
| `fix-spelling`                 | Fixes spelling, grammar and punctuation in selected text and changes nothing else.                         |
| `summarize`                    | Summarizes a page, a linked page or selected text.                                                         |

Built-in skills update with the extension. The last four are Manual: they run when pinned or picked, and the agent does not list them on its own.

## Pinning a skill

A skill can be pinned to where you use it, in Settings → Smart bar, Right-click menu and Skills:

- **Smart bar.** A pinned skill is a button next to selected text, in the list for page text or the one for text fields. It runs on the selection with the smart bar's model and shows the result in a card, with Replace and Insert below in a text field. Explain is pinned for page text, and Improve writing and Fix spelling & grammar for text fields.
- **Right-click menu.** A pinned skill runs in the side panel on the page, the selected text or, for Summarize, a link. Summarize is pinned by default.
- **New chat.** Pinned skills appear as buttons in an empty chat and run on the page you are viewing. Summarize is pinned by default.

Each list holds up to six skills. A skill you turned Off is not shown there.

## Record a skill

You can teach the agent a browser task by doing it once yourself:

1. Open the side panel on the page where the task starts and choose **+ → Record a skill**.
2. Optionally say what it is for and what changes each time (for example "the week and the project"), then choose **Start recording**. A **Recording · Stop** pill stays at the top of the page while it records.
3. Do the task. Each step shows up in the side panel: delete steps you did by mistake, mark a step **Changes each time**, or keep what you typed in a field as an example (never offered for passwords, codes or card numbers, and only while the page still shows it).
4. Choose **Stop** (in the side panel or on the pill). The model writes a skill from the steps: a name such as `submit-weekly-timesheet`, a description, and instructions with the inputs, steps and how to check the result.
5. Check the name and description, and open **Instructions the agent will follow** to read or edit what the skill will tell the agent. Then choose **Save and check**. The skill runs once in a new tab: the agent asks for the inputs, asks you to fill passwords on the page yourself, and asks before the final submit, purchase, send or delete. When it works, the skill is marked **Verified** and you can let the agent use it automatically. **Skip, save as draft** saves it without the check.

Only a check marks a skill **Verified**: when its steps or its recording are edited (in Settings or by the agent), or a later check goes differently, it is a **Draft** again until it is checked again: choose **Check again** on the skill in Settings → Skills, which runs the check from the side panel.

If the check went differently, choose **Fix the steps** (the agent edits the skill from the run), **Record again from here** (records the rest again in the check tab, keeping the earlier steps), or **Save as draft**.

Recorded skills are ordinary skills: `SKILL.md` plus `references/demonstration.json`, the recorded steps with what each element is called on the page, used only as hints. They start as **Manual**, sync like your other skills and show **Recorded · Draft** or **Recorded · Verified** in Settings. You record one task at a time. Recording stops when its tab closes or after 15 minutes without a step; nothing is sent to the model then until you open the side panel and choose **Write the skill** (or **Discard**). The same happens when you press **Stop** on the pill before you allowed your model's provider. The agent does not work in a tab while it is being recorded, and you can't start recording a tab the agent is working in. If the step list says actions or steps in embedded frames could not be recorded, check the steps before you stop, or do those parts another way. Record short tasks: long recordings (over about 40 steps) make weaker skills, and at most 100 steps are kept. Sign in before you record. What recording captures is described in [Permissions and privacy](permissions-and-privacy.md#teach-mode-recording).

If you sync with a device that still runs OpenBrowserAgent 0.2.0, editing a recorded skill there (in Settings or by the agent) removes its **Recorded** and **Verified** marks on every device; the skill itself and its steps stay.

## Settings

Open **Settings → Agents & skills → Skills**. For each skill you can choose:

- **Auto**: the agent uses it when a request fits (the default).
- **Manual**: only when you pick it with `/` or "+". The agent does not see Manual skills on its own.
- **Off**: never used.

Built-in skills can't be edited. **Customize** makes your own copy with the same name, which replaces the built-in until you delete it; **Revert to built-in** deletes the copy.

You can also create skills, import `.zip` or `.skill` packages and download skills there. In a chat, ask the agent to "save what we just did as a skill" to turn a finished task into one.

A skill description may be up to 1,024 characters, the limit of the SKILL.md format, and the agent sees all of it. With more than 100 skills on Auto the Skills page shows a warning: set the ones you rarely need to Manual or Off.
