import type { TeachStep } from "./types";

export type FieldSignals = {
  tag: string;
  type?: string;
  autocomplete?: string;
  id?: string;
  name?: string;
  label?: string;
  placeholder?: string;
  wasPassword?: boolean;
  masked?: boolean;
};

const SECRET_AUTOCOMPLETE = new Set([
  "current-password",
  "new-password",
  "one-time-code",
]);

const SECRET_WORDS = new Set([
  "password",
  "passwd",
  "pwd",
  "pass",
  "passcode",
  "passphrase",
  "pin",
  "otp",
  "totp",
  "2fa",
  "mfa",
  "cvv",
  "cvc",
  "csc",
  "cvv2",
  "ssn",
  "token",
  "secret",
  "apikey",
  "passwort",
  "contraseña",
  "contrasena",
  "senha",
  "mdp",
  "clave",
  "cryptogramme",
  "tan",
]);

const SECRET_PHRASES = [
  "one time code",
  "one time password",
  "verification code",
  "security code",
  "auth code",
  "authentication code",
  "card number",
  "credit card",
  "cc number",
  "card no",
  "social security",
  "api key",
  "access key",
  "private key",
  "secret key",
  "mot de passe",
  "code de sécurité",
  "code de vérification",
  "numéro de carte",
  "código de seguridad",
  "código de verificación",
  "número de tarjeta",
  "código de segurança",
  "código de verificação",
  "número do cartão",
];

const SECRET_SUBSTRINGS = [
  "kennwort",
  "passwort",
  "kartennummer",
  "sicherheitscode",
  "prüfziffer",
  "prüfnummer",
  "bestätigungscode",
  "einmalcode",
  "парол",
  "密码",
  "密碼",
  "口令",
  "验证码",
  "驗證碼",
  "安全码",
  "安全碼",
  "卡号",
  "卡號",
  "パスワード",
  "暗証番号",
  "認証コード",
  "セキュリティコード",
  "カード番号",
  "비밀번호",
  "인증번호",
  "카드번호",
];

export function fieldWords(value: string | undefined) {
  return (value || "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Za-z])(\d)/g, "$1 $2")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function textIsSecret(value: string | undefined) {
  if (!value) return false;
  const lower = value.toLowerCase();
  if (SECRET_SUBSTRINGS.some((part) => lower.includes(part))) return true;
  const words = fieldWords(value);
  if (!words) return false;
  const joined = ` ${words} `;
  const compactWords = ` ${words.replace(/(\D) (\d)/g, "$1$2")} `;
  return (
    words.split(" ").some((word) => SECRET_WORDS.has(word)) ||
    compactWords
      .trim()
      .split(" ")
      .some((word) => SECRET_WORDS.has(word)) ||
    SECRET_PHRASES.some((phrase) => joined.includes(` ${phrase} `))
  );
}

function autocompleteIsSecret(value: string | undefined) {
  return (value || "")
    .toLowerCase()
    .split(/\s+/)
    .some((token) => SECRET_AUTOCOMPLETE.has(token) || token.startsWith("cc-"));
}

export function isSecretField(field: FieldSignals) {
  if (field.wasPassword || field.masked) return true;
  if (field.type?.toLowerCase() === "password") return true;
  if (autocompleteIsSecret(field.autocomplete)) return true;
  return [field.id, field.name, field.label, field.placeholder].some(
    textIsSecret,
  );
}

export function isSecretStep(step: Pick<TeachStep, "target" | "field">) {
  if (!step.field) return false;
  if (step.field.secret) return true;
  const target = step.target;
  return isSecretField({
    tag: target?.tag || "",
    type: step.field.inputType,
    id: target?.id,
    name: target?.nameAttribute,
    label: [target?.label, target?.name].filter(Boolean).join(" ") || undefined,
    placeholder: target?.placeholder,
  });
}
