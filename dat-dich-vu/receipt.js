(() => {
  "use strict";
  let pdfLibrary;
  const currency = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
  const date = new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh"
  });

  function makeImage(receipt) {
    const canvas = document.createElement("canvas");
    canvas.width = 1000;
    canvas.height = 680;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fffefa";
    ctx.fillRect(0, 0, 1000, 680);
    ctx.fillStyle = "#123d32";
    ctx.fillRect(0, 0, 1000, 166);
    ctx.fillStyle = "#fffefa";
    ctx.font = "bold 34px Arial";
    ctx.fillText("Phatdatagency", 58, 67);
    ctx.font = "30px Arial";
    ctx.fillText("Biên lai thanh toán", 58, 122);
    ctx.fillStyle = "#123d32";
    ctx.font = "bold 60px Arial";
    ctx.fillText(currency.format(receipt.amount), 58, 260, 884);
    const rows = [
      ["Mã đơn", receipt.code],
      ["Dịch vụ", receipt.service],
      ["Phương thức", receipt.method],
      ["Hệ thống xác nhận lúc", date.format(new Date(receipt.confirmedAt))]
    ];
    for (const [i, [label, value]] of rows.entries()) {
      const y = 340 + i * 61;
      ctx.fillStyle = "#43554b";
      ctx.font = "25px Arial";
      ctx.fillText(label, 58, y, 325);
      ctx.fillStyle = "#123d32";
      ctx.font = "bold 25px Arial";
      ctx.fillText(value || "—", 410, y, 532);
    }
    ctx.font = "23px Arial";
    ctx.fillText("Đã xác nhận thanh toán", 58, 617);
    return canvas.toDataURL("image/png");
  }

  function loadPdf() {
    if (window.jspdf?.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    pdfLibrary ||= new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js";
      script.onload = () => window.jspdf?.jsPDF ? resolve(window.jspdf.jsPDF) : reject(new Error("PDF unavailable"));
      script.onerror = reject;
      document.head.append(script);
    }).catch(error => { pdfLibrary = undefined; throw error; });
    return pdfLibrary;
  }

  async function savePdf(receipt, image) {
    const JsPDF = await loadPdf();
    const pdf = new JsPDF({ unit: "mm", format: "a4" });
    pdf.addImage(image, "PNG", 12, 16, 186, 126.48);
    pdf.save("bien-lai-" + receipt.code + ".pdf");
  }

  window.pdaReceipt = { makeImage, savePdf };
})();
