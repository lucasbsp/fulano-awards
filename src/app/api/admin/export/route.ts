import { buildResultsCsv, resultsFileName } from "@/lib/csv";
import { getAdminOrNull } from "@/lib/dal";
import { getResultsAsAdmin } from "@/lib/queries";

export async function GET(): Promise<Response> {
  const headers = { "Cache-Control": "no-store" };

  if (!(await getAdminOrNull())) {
    return new Response("Acesso negado.", { status: 403, headers });
  }

  const results = await getResultsAsAdmin();
  if (!results) return new Response("Nenhuma edição ativa.", { status: 404, headers });

  const { edition, categories } = results;
  return new Response(buildResultsCsv(edition, categories), {
    headers: {
      ...headers,
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${resultsFileName(edition)}"`,
    },
  });
}
