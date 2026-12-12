import { useState } from "react";
import { Download, PartyPopper } from "lucide-react";

// A recommendation contains a count and a generic referral only. The worksheet,
// file name, template link, questions, choices and answer keys never enter it.
async function invitationImage(count: number) {
  const { toCanvas } = await import("qrcode");
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 750;
  const ctx = canvas.getContext("2d")!;
  const [paper, logo] = await Promise.all(
    ["/art/form.svg", "/brand/logo.svg"].map(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      return img;
    }),
  );
  await document.fonts.ready;
  ctx.fillStyle = "#fffbf3";
  ctx.fillRect(0, 0, 1200, 750);
  ctx.fillStyle = "#e7deef";
  for (let x = 12; x < 1200; x += 28)
    for (let y = 12; y < 750; y += 28) {
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, 2 * Math.PI);
      ctx.fill();
    }
  ctx.drawImage(logo, 72, 63, 64, 67);
  ctx.fillStyle = "#25223a";
  ctx.font = "900 46px 'Nunito Sans Variable', sans-serif";
  ctx.fillText("FormSprout", 148, 115);
  ctx.font = "900 95px 'Nunito Sans Variable', sans-serif";
  ctx.fillText("Prep win!", 72, 269);
  ctx.fillStyle = "#7045ea";
  ctx.fillText(count + (count === 1 ? " question" : " questions"), 72, 382, 670);
  ctx.fillStyle = "#25223a";
  ctx.fillText("ready for class.", 72, 490, 670);
  ctx.drawImage(paper, 726, 64, 440, 484);
  ctx.font = "700 36px 'DM Sans Variable', sans-serif";
  ctx.fillText("Have a worksheet? Scan to try it.", 72, 610);
  ctx.font = "500 29px 'DM Sans Variable', sans-serif";
  ctx.fillText("Turn paper quizzes into Google Forms for free.", 72, 662);
  const qr = await toCanvas(location.origin + "/?via=card#examples", {
    width: 200,
    margin: 3,
    color: { dark: "#25223a" },
  });
  ctx.drawImage(qr, 895, 516);
  return canvas.toDataURL("image/png");
}

export function TeacherCard({ count }: { count: number }) {
  const [url, setURL] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  return (
    <>
      <button
        className="text-button"
        disabled={busy}
        onClick={async (e) => {
          if (url) {
            setURL("");
            return;
          }
          const target = e.currentTarget;
          setBusy(true);
          setError(false);
          try {
            setURL(await invitationImage(count));
            requestAnimationFrame(() => target.parentElement?.scrollIntoView({ block: "end" }));
          } catch {
            setError(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        <PartyPopper />
        {url ? "Hide card" : busy ? "Drawing…" : "Make a celebration card"}
      </button>
      {url && (
        <div className="teacher-card">
          <img src={url} alt={count + " ready for class. QR code links to FormSprout examples."} />
          <p>Only the question count and a link to FormSprout are shared.</p>
          <a className="button" href={url} download="FormSprout-classroom-win.png">
            <Download />
            Download card
          </a>
        </div>
      )}
      {error && <p role="alert">Couldn’t draw the card. Try copying an invite.</p>}
    </>
  );
}
