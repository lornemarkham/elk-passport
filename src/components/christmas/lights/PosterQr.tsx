"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, QrCode } from "lucide-react";

/** The page a visitor lands on when they scan a display's poster. */
export function posterPath(id: string): string {
  return `/christmas/lights/${id}`;
}

/**
 * A printable QR for an approved display: a family puts it on the window or
 * the gate, a visitor scans it and lands on the display's own page. Drawn in
 * the browser so it points at whichever host is serving the page.
 */
export function PosterQr({
  id,
  name,
}: {
  readonly id: string;
  readonly name: string;
}) {
  // The full address once the code is open; null while it is closed.
  const [full, setFull] = useState<string | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!full) return;
    QRCode.toDataURL(full, {
      margin: 2,
      width: 480,
      errorCorrectionLevel: "M",
      color: { dark: "#082319", light: "#ffffff" },
    })
      .then(setSrc)
      .catch(() => setSrc(null));
  }, [full]);
  function toggle() {
    if (full) {
      setFull(null);
      setSrc(null);
      return;
    }
    setFull(`${window.location.origin}${posterPath(id)}`);
  }
  const open = full !== null;
  return (
    <section
      className="space-y-3 rounded-[24px] bg-white p-5 shadow-[0_6px_24px_rgba(8,35,25,0.08)]"
      data-testid="pin-poster-qr"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={toggle}
        className="inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-bold text-[#082319] ring-1 ring-[#0f3b2b]/25"
      >
        <QrCode className="h-5 w-5" aria-hidden />
        {open ? "Hide the poster code" : "Make a poster code"}
      </button>
      {full && (
        <div className="space-y-3">
          <p className="text-sm text-[#3d4a43]">
            Put this on your window or gate. A visitor who scans it lands on{" "}
            <span className="font-bold">{name}</span> on the Christmas Lights
            Map.
          </p>
          {src ? (
            <div className="inline-block rounded-2xl bg-white p-2 ring-1 ring-[#0f3b2b]/15">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={`QR code that opens ${name} on the Christmas Lights Map`}
                width={240}
                height={240}
              />
            </div>
          ) : (
            <p className="text-sm text-[#3d4a43]" role="status">
              The code could not be drawn here. The link is below.
            </p>
          )}
          <p className="font-mono text-sm break-all">
            {full.replace(/^https?:\/\//, "")}
          </p>
          {src && (
            <a
              href={src}
              download={`${id}-lights-poster-code.png`}
              className="inline-flex min-h-12 items-center gap-2 font-bold text-[#0f3b2b] underline-offset-4 hover:underline"
            >
              <Download className="h-5 w-5" aria-hidden /> Download for printing
            </a>
          )}
        </div>
      )}
    </section>
  );
}
