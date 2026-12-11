import { DirectionProvider, useDirection } from "@base-ui/react/direction-provider";
import { createContext, useContext, type ReactNode } from "react";
import type { MessageKey, Messages, MessageValues } from "./messages.en";

export type MessageAdapter = (key: MessageKey, values?: MessageValues) => string;

export type KalaaProviderProps = {
  locale?: string;
  dir?: "ltr" | "rtl";
  /** Wrap children in a div with the supplied dir and lang attributes. */
  asRoot?: boolean;
  messages?: Partial<Messages>;
  t?: MessageAdapter;
  children: ReactNode;
};

export const KalaaContext = createContext<Omit<KalaaProviderProps, "children" | "asRoot">>({});

export { useDirection };

// Portals need a DOM attribute because they sit outside the root wrapper.
export function usePortalDirection() {
  return useContext(KalaaContext).dir;
}

export function KalaaProvider({ children, asRoot = false, dir, locale, ...settings }: KalaaProviderProps) {
  const parent = useContext(KalaaContext);
  const direction = dir ?? parent.dir;
  const content = asRoot ? (
    <div dir={dir} lang={locale}>
      {children}
    </div>
  ) : (
    children
  );

  return (
    <KalaaContext.Provider value={{ ...settings, dir: direction, locale: locale ?? parent.locale }}>
      {dir === undefined ? content : <DirectionProvider direction={dir}>{content}</DirectionProvider>}
    </KalaaContext.Provider>
  );
}
