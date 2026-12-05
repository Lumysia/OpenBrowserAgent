import { FileText } from "lucide-react";
import { useEffect, useRef } from "react";
import type { PickedSkill } from "../../src/shared/types";
import { ActionListItem } from "../../src/ui/components";
import { skillDisplay } from "../../src/ui/skill-display";
import { filterSkills, slashSkillQuery } from "./skill-context";
import { useMessages } from "../../src/ui/messages";
import { usePickerKeys } from "./use-picker-keys";

export function SkillPickerList({
  id,
  skills,
  selectedIds = [],
  activeIndex,
  onPick,
  onHover,
}: {
  id?: string;
  skills: PickedSkill[];
  selectedIds?: string[];
  activeIndex?: number;
  onPick: (skill: PickedSkill) => void;
  onHover?: (index: number) => void;
}) {
  const t = useMessages();
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (activeIndex === undefined) return;
    listRef.current
      ?.querySelector(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);
  if (!skills.length)
    return (
      <div className="composer-menu-empty">{t.sidepanel.noSkillsFound}</div>
    );
  return (
    <div
      ref={listRef}
      id={id}
      role="listbox"
      aria-label={t.options.skills}
      className="composer-picker-list"
    >
      {skills.map((skill, index) => {
        const selected = selectedIds.includes(skill.id);
        const { name, description } = skillDisplay(skill, t);
        return (
          <ActionListItem
            key={skill.id}
            id={id ? `${id}-${index}` : undefined}
            data-index={index}
            role="option"
            aria-selected={
              activeIndex === undefined ? selected : activeIndex === index
            }
            className="composer-picker-item"
            icon={<FileText size={18} />}
            title={name}
            hint={description || undefined}
            active={activeIndex === index}
            checked={selected}
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => onHover?.(index)}
            onClick={() => onPick(skill)}
          />
        );
      })}
    </div>
  );
}

export function useSlashSkillPicker({
  input,
  skills,
  onPick,
}: {
  input: string;
  skills: PickedSkill[];
  onPick: (skill: PickedSkill) => void;
}) {
  const t = useMessages();
  const query = slashSkillQuery(input);
  const matches =
    query === undefined
      ? []
      : filterSkills(skills, query, (skill) => skillDisplay(skill, t));
  return usePickerKeys({
    triggered: query !== undefined && !!skills.length,
    matches,
    dismissKey: input,
    resetKey: query,
    onPick,
  });
}
