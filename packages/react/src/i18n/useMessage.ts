import { useContext } from "react";
import { KalaaContext } from "./KalaaProvider";
import { messagesEn, type MessageKey, type MessageValues } from "./messages.en";

/** Resolve messages from one context read, including inside render loops. */
export function useMessages() {
  const { messages, t } = useContext(KalaaContext);

  return (key: MessageKey, values?: MessageValues, explicit?: string): string => {
    if (explicit !== undefined) return explicit;
    if (t) return t(key, values);

    const template = messages?.[key] ?? messagesEn[key];
    return values
      ? template.replace(/\{(\w+)\}/g, (token, name: string) =>
          Object.hasOwn(values, name) ? String(values[name]) : token,
        )
      : template;
  };
}

/** Resolve a built-in string, optionally supplying an explicit component label. */
export function useMessage(key: MessageKey, values?: MessageValues, explicit?: string): string {
  return useMessages()(key, values, explicit);
}
