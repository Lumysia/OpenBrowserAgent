export type Plural = { other: string } & Partial<
  Record<Intl.LDMLPluralRule, string>
>;

export function plural(forms: Plural): Plural {
  return forms;
}
