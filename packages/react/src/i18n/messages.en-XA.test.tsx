// @vitest-environment node
import { expect, it } from "vitest";
import { messagesEn, type MessageKey } from "./messages.en";
import { pseudoMessages } from "./messages.en-XA";

it("pseudolocalises the entire English catalog and preserves placeholder tokens", () => {
  expect(Object.keys(pseudoMessages).sort()).toEqual(Object.keys(messagesEn).sort());
  for (const key of Object.keys(messagesEn) as MessageKey[]) {
    const template = messagesEn[key];
    const pseudo = pseudoMessages[key];
    expect(pseudo).toMatch(/^\[.+\]$/);
    expect(pseudo.match(/\{\w+\}/g)).toEqual(template.match(/\{\w+\}/g));
  }
  expect(pseudoMessages["pagination.page"]).toContain("Þàğë {page} öƒ {pageCount}");
});
