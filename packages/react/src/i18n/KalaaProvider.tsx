import { createContext, type ReactNode } from "react";
import type { MessageKey, Messages, MessageValues } from "./messages.en";

export type MessageAdapter = (key: MessageKey, values?: MessageValues) => string;

export type KalaaProviderProps = {
  locale?: string;
  dir?: "ltr" | "rtl";
  messages?: Partial<Messages>;
  t?: MessageAdapter;
  children: ReactNode;
};

export const KalaaContext = createContext<Omit<KalaaProviderProps, "children">>({});

export function KalaaProvider({ children, ...settings }: KalaaProviderProps) {
  return <KalaaContext.Provider value={settings}>{children}</KalaaContext.Provider>;
}
