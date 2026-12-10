import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

// The picture shown when a page is shared (Telegram, WhatsApp, Facebook…):
// the logo on navy, with the title in the page's language and, below it,
// in the other language. Ge'ez needs a real font file: next/font only keeps
// WOFF2, which the image renderer cannot read, so the TTF files live in
// src/assets/fonts (SIL Open Font License, licences next to them).
// src/assets/share-logo.png is the whole logo scaled down
// (scripts/make-share-logo.mjs).

export const SHARE_SIZE = { width: 1200, height: 630 };
export const SHARE_TYPE = "image/png";
export const SHARE_ALT = "ቤተ ዶኪማስ · Bete Dokimas";

const ASSETS = path.join(process.cwd(), "src", "assets");

let loaded: Promise<[Buffer, Buffer, string]> | null = null;
function assets() {
  loaded ??= Promise.all([
    readFile(path.join(ASSETS, "fonts", "NotoSansEthiopic-Bold.ttf")),
    readFile(path.join(ASSETS, "fonts", "Poppins-SemiBold.ttf")),
    readFile(path.join(ASSETS, "share-logo.png")).then((b) => `data:image/png;base64,${b.toString("base64")}`),
  ]);
  return loaded;
}

const GOLD = "#C3B59B";
const NAVY = "#20283B";

export async function shareImage({
  kicker,
  title,
  subtitle,
}: {
  /** Small gold line above the title, such as the course type. */
  kicker: string;
  title: string;
  /** The title in the other language, or a short line about the page. */
  subtitle?: string;
}): Promise<ImageResponse> {
  const [ethiopic, poppins, logo] = await assets();
  const titleSize = title.length > 60 ? 46 : title.length > 34 ? 56 : 66;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: NAVY,
          fontFamily: "Poppins, Noto Sans Ethiopic",
        }}
      >
        <div style={{ display: "flex", flex: 1, alignItems: "center", padding: "0 64px", gap: 56 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} width={300} height={300} alt="" style={{ borderRadius: 32, border: `2px solid ${GOLD}66` }} />
          <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
            <div style={{ color: GOLD, fontSize: 28, marginBottom: 18, display: "flex" }}>{kicker}</div>
            <div style={{ color: "#ffffff", fontSize: titleSize, lineHeight: 1.25, display: "flex" }}>{title}</div>
            {subtitle ? (
              <div style={{ color: "#e9e4da", fontSize: 30, lineHeight: 1.35, marginTop: 20, display: "flex" }}>
                {subtitle}
              </div>
            ) : null}
          </div>
        </div>
        {/* A plain stand-in for the kaba band: gold, navy and gold stripes. */}
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ height: 8, background: GOLD }} />
          <div style={{ height: 6, background: "#2f3a55" }} />
          <div style={{ height: 14, background: GOLD }} />
        </div>
      </div>
    ),
    {
      ...SHARE_SIZE,
      fonts: [
        { name: "Poppins", data: poppins, weight: 600, style: "normal" },
        { name: "Noto Sans Ethiopic", data: ethiopic, weight: 700, style: "normal" },
      ],
    },
  );
}
