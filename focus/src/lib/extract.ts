import mammoth from "mammoth/mammoth.browser";
import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export async function fileToText(f: File): Promise<string> {
  const n = f.name.toLowerCase();
  if (n.endsWith(".pdf")) {
    const pdf = await pdfjs.getDocument({ data: await f.arrayBuffer() }).promise;
    let t = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const c = await (await pdf.getPage(i)).getTextContent();
      t += c.items.map((x: any) => x.str).join(" ") + "\n";
    }
    return t;
  }
  if (n.endsWith(".docx")) return (await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value;
  return f.text();
}
