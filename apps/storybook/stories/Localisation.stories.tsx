import { DropZone, Pagination, Spinner } from "@kalaa/react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";

function Localisation() {
  const [page, setPage] = useState(2);

  return (
    <main className="foundation">
      <h1>Localisation</h1>
      <p>Use the Locale and Direction toolbars to see how built-in text and layout respond.</p>
      <ul>
        <li>
          Pass <code>locale</code> and a <code>messages</code> catalog to <code>KalaaProvider</code>.
          Unspecified keys use English.
        </li>
        <li>
          Pass a <code>t(key, values)</code> adapter to resolve messages with your translation library.
          Explicit component labels take precedence.
        </li>
        <li>
          Set <code>dir</code> to <code>ltr</code> or <code>rtl</code> and apply it to your document. Use{" "}
          <code>asRoot</code> to put the language and direction attributes on a provider wrapper.
        </li>
      </ul>
      <div className="stack">
        <Pagination page={page} pageCount={5} onPageChange={setPage} />
        <DropZone accept=".csv" maxSizeBytes={1024 * 1024} />
        <Spinner />
      </div>
    </main>
  );
}

export default { title: "Foundations/Localisation", component: Localisation } satisfies Meta<
  typeof Localisation
>;
export const Overview: StoryObj<typeof Localisation> = {};
