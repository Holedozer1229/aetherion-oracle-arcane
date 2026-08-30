export type TranscriptMsg = { role: "user" | "assistant"; content: string };

function stamp() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
}

function safeSlug(s: string) {
  return (s || "aetherion-chat")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40) || "aetherion-chat";
}

function formatText(title: string, messages: TranscriptMsg[]) {
  const header = `AETHERION · Chat Transcript\n${title}\nExported ${new Date().toLocaleString()}\n${"=".repeat(60)}\n\n`;
  const body = messages
    .map((m) => `${m.role === "user" ? "YOU" : "AETHERION"}:\n${m.content}\n`)
    .join("\n" + "-".repeat(40) + "\n\n");
  return header + body;
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportTranscriptText(title: string, messages: TranscriptMsg[]) {
  const text = formatText(title, messages);
  download(new Blob([text], { type: "text/plain;charset=utf-8" }), `${safeSlug(title)}-${stamp()}.txt`);
}

/** Lazy-loads jspdf only when the user exports a PDF (keeps Chat chunk lean). */
export async function exportTranscriptPdf(title: string, messages: TranscriptMsg[]) {
  const { default: jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 48;
  const maxW = pageW - margin * 2;
  let y = margin;

  const addLine = (text: string, opts: { size: number; bold?: boolean; color?: [number, number, number] }) => {
    doc.setFont("helvetica", opts.bold ? "bold" : "normal");
    doc.setFontSize(opts.size);
    doc.setTextColor(...(opts.color ?? [30, 30, 30] as [number, number, number]));
    const lines = doc.splitTextToSize(text, maxW);
    for (const ln of lines) {
      if (y > pageH - margin) {
        doc.addPage();
        y = margin;
      }
      doc.text(ln, margin, y);
      y += opts.size * 1.25;
    }
  };

  addLine("AETHERION · Chat Transcript", { size: 16, bold: true, color: [90, 60, 160] });
  addLine(title, { size: 11, color: [80, 80, 80] });
  addLine(`Exported ${new Date().toLocaleString()}`, { size: 9, color: [130, 130, 130] });
  y += 8;
  doc.setDrawColor(200);
  doc.line(margin, y, pageW - margin, y);
  y += 16;

  for (const m of messages) {
    const label = m.role === "user" ? "YOU" : "AETHERION";
    addLine(label, {
      size: 10,
      bold: true,
      color: m.role === "user" ? [40, 90, 160] : [120, 60, 160],
    });
    addLine(m.content || "", { size: 11 });
    y += 10;
  }

  doc.save(`${safeSlug(title)}-${stamp()}.pdf`);
}
