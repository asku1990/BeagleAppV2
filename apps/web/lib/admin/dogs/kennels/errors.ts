import type { MessageKey } from "@/lib/i18n/messages";

type KennelCreateError = { kind: "field" | "form"; key: MessageKey };

function getErrorCode(error: unknown) {
  return error instanceof Error && "errorCode" in error
    ? error.errorCode
    : undefined;
}

function getAccessErrorKey(code: unknown): MessageKey | undefined {
  switch (code) {
    case "UNAUTHENTICATED":
      return "admin.dogs.kennels.error.signIn";
    case "FORBIDDEN":
      return "admin.dogs.kennels.error.forbidden";
  }
}

export function getKennelCreateError(error: unknown): KennelCreateError {
  const code = getErrorCode(error);
  switch (code) {
    case "INVALID_KENNEL_NAME":
      return { kind: "field", key: "admin.dogs.kennels.error.name" };
    case "KENNEL_ALREADY_EXISTS":
      return { kind: "field", key: "admin.dogs.kennels.error.duplicate" };
    default:
      return {
        kind: "form",
        key: getAccessErrorKey(code) ?? "admin.dogs.kennels.error.create",
      };
  }
}

export function getKennelListErrorKey(error: unknown): MessageKey {
  return (
    getAccessErrorKey(getErrorCode(error)) ?? "admin.dogs.kennels.error.list"
  );
}
