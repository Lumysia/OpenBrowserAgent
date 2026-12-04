import type { ReactNode } from "react";
import { cn } from "../utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./card";

export function SettingsPageHeader({
  icon,
  title,
  description,
  actions,
}: {
  icon: ReactNode;
  title: ReactNode;
  description: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="settings-page-header">
      <div>
        <h1 className="settings-page-title">
          {icon} {title}
        </h1>
        <p className="muted">{description}</p>
      </div>
      {actions && <div className="settings-page-actions">{actions}</div>}
    </div>
  );
}

export function SettingsSection({
  icon,
  title,
  description,
  danger,
  className,
  contentClassName,
  children,
}: {
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  danger?: boolean;
  className?: string;
  contentClassName?: string;
  children?: ReactNode;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle
          className={cn("settings-section-title", danger && "danger-title")}
        >
          {icon} {title}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      {children && (
        <CardContent className={contentClassName}>{children}</CardContent>
      )}
    </Card>
  );
}

export function SettingsSubheading({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
}) {
  return (
    <div>
      <span className="settings-section-title">
        {icon} {title}
      </span>
      {description && <p className="muted">{description}</p>}
    </div>
  );
}
