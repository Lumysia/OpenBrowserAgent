export const fillForm = {
  name: "fill-form",
  description:
    "Fill in or complete any web form: sign-ups, applications, bookings, checkouts, profiles, from details the user gives or a file. Checks every field; submits only when told to.",
  body: `# Fill a form

- Values come from the user's message, attachments (\`read\` "attachment:ID") or files they point to. Never invent personal data, and respect what the user rules out ("no newsletter", "don't save my card").
- Look at every field, section and step before filling: required fields, formats and the options of each select. If a required value is missing or a choice is ambiguous, ask once with \`ask\`, all questions together. Leave optional fields empty unless the user gave a value.
- Leave consent, marketing and newsletter boxes unticked unless the user asked for them; tick required terms only when the user asked you to submit.
- Pick select options by their visible text. Date inputs take YYYY-MM-DD. For autocomplete fields, type, wait for the suggestions, then pick the matching one.
- Compare the result with the intended values and fix mismatches and validation errors. On a multi-step form, check each step before "Next".
- Submit only if the user clearly asked to submit, send, apply, book or order: filling is not permission to submit. Otherwise stop, say the form is filled and waiting for their review, and list the values you entered and anything left blank.
- Before something irreversible (payment, order, application), check it meets every constraint the user gave. After submitting, report the confirmation (number or message). Keep the form's tab open.
`,
};
