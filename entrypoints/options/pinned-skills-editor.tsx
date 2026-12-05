import { X } from "lucide-react";
import { useId } from "react";
import { PINNED_SKILLS_MAX_PER_SURFACE } from "../../src/shared/config";
import {
  pinnedSkillTitle,
  pinSkill,
  resolvePinnedSkills,
  unpinSkill,
} from "../../src/shared/pinned-skills";
import { availableSkills } from "../../src/shared/skill-catalog";
import { normalizeSkillName } from "../../src/shared/skills";
import { formatMessage } from "../../src/shared/text";
import {
  Badge,
  Button,
  EMPTY_STATE_VARIANT,
  EmptyState,
  IconTooltip,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import { useSkillCatalog } from "../../src/ui/useSkillCatalog";

export function PinnedSkillsEditor({
  hideLabel = false,
  names,
  onChange,
}: {
  hideLabel?: boolean;
  names: string[];
  onChange: (names: string[]) => void;
}) {
  const t = useMessages();
  const s = t.settings.pinned;
  const id = useId();
  const { entries } = useSkillCatalog();
  if (!entries) return null;
  const pinned = resolvePinnedSkills(names, entries, t);
  const pinnedNames = new Set(pinned.map((item) => item.name));
  const choices = availableSkills(entries).filter(
    (skill) => !pinnedNames.has(normalizeSkillName(skill.name)),
  );
  const full = pinned.length >= PINNED_SKILLS_MAX_PER_SURFACE;
  return (
    <div className="settings-host-list">
      <Label htmlFor={id} className={hideLabel ? "visually-hidden" : undefined}>
        {s.label}
      </Label>
      {pinned.length ? (
        <div className="settings-chip-list">
          {pinned.map(({ name, title }) => {
            const remove = formatMessage(s.remove, { skill: title });
            return (
              <Badge key={name} className="settings-chip">
                <span className="settings-chip-label">{title}</span>
                <IconTooltip label={remove}>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="settings-chip-remove"
                    aria-label={remove}
                    onClick={() => onChange(unpinSkill(names, name))}
                  >
                    <X size={12} />
                  </Button>
                </IconTooltip>
              </Badge>
            );
          })}
        </div>
      ) : (
        <EmptyState variant={EMPTY_STATE_VARIANT.inline} title={s.none} />
      )}
      {full ? (
        <small className="muted">
          {formatMessage(s.full, { max: PINNED_SKILLS_MAX_PER_SURFACE })}
        </small>
      ) : (
        <Select
          value=""
          onValueChange={(name) => onChange(pinSkill([...pinnedNames], name))}
        >
          <SelectTrigger id={id} disabled={!choices.length}>
            <SelectValue placeholder={s.add} />
          </SelectTrigger>
          <SelectContent>
            {choices.map((skill) => (
              <SelectItem key={skill.id} value={skill.name}>
                {pinnedSkillTitle(skill, t)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
