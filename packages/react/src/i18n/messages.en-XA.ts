import { messagesEn, type MessageKey, type Messages } from "./messages.en";

const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const accented = "àƀçđëƒğħïĵķľɱñöþɋřšţüṽŵẋÿžÀɃÇĐËƑĞĦÏĴĶĽṀÑÖÞɊŘŠŢÜṼŴẊŸŽ";

function pseudolocalise(message: string) {
  const localised = message.replace(/\{\w+\}|[a-z]/gi, (part) =>
    part.startsWith("{") ? part : accented[alphabet.indexOf(part)],
  );
  const length = message.replace(/\{\w+\}/g, "").length;
  const padding = " öö"
    .repeat(Math.ceil((length * 0.4) / 3))
    .slice(0, Math.ceil(length * 0.4))
    .trimEnd();
  return `[${localised}${padding}]`;
}

export const pseudoMessages = Object.fromEntries(
  (Object.keys(messagesEn) as MessageKey[]).map((key) => [key, pseudolocalise(messagesEn[key])]),
) as Messages;
