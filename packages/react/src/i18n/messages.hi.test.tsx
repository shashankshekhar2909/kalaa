// @vitest-environment node
import { expect, it } from "vitest";
import { messagesEn, type MessageKey } from "./messages.en";
import { messagesHi } from "./messages.hi";

it("provides every English message in Hindi with the same placeholder tokens", () => {
  expect(Object.keys(messagesHi).sort()).toEqual(Object.keys(messagesEn).sort());

  for (const key of Object.keys(messagesEn) as MessageKey[]) {
    const placeholders = (message: string) => (message.match(/\{\w+\}/g) ?? []).sort();
    expect(placeholders(messagesHi[key]), key).toEqual(placeholders(messagesEn[key]));
  }
});
