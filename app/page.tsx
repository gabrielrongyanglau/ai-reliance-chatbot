import { PROBLEMS } from "@/lib/problems";
import Practice from "./Practice";

export const dynamic = "force-dynamic";

type SP = Promise<Record<string, string | string[] | undefined>>;

// Embedded in Qualtrics as:  /?cond=ai|noai&rid=${e://Field/ResponseID}
export default async function Page({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const condRaw = String(sp.cond ?? "").toLowerCase();
  const cond = condRaw === "ai" ? "ai" : condRaw === "noai" ? "noai" : null;
  if (!cond) {
    return (
      <main className="loading">
        Setup error: this page needs <code>?cond=ai</code> or <code>?cond=noai</code> in its address.
      </main>
    );
  }
  const rid = String(sp.rid ?? "")
    .replace(/[^A-Za-z0-9_-]/g, "")
    .slice(0, 64);
  // Only the problem text goes to the browser; answers stay on the server.
  const problems = PROBLEMS.map(({ id, text }) => ({ id, text }));
  return <Practice cond={cond} rid={rid} problems={problems} debug={sp.debug === "1"} />;
}
