import { ImageResponse } from "next/og";
import { SITE } from "@/lib/site";

export const alt = `${SITE.name}. ${SITE.headline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Image rendering cannot read CSS variables, so these repeat globals.css.
const YELLOW = "#ffd84d";
const INK = "#141a33";
const MUTED = "#545c78";
const SURFACE = "#ffffff";
const FIELD = "#7b839c";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: SURFACE,
          color: INK,
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{ display: "flex", background: YELLOW, padding: "44px 80px", fontSize: 44 }}
        >
          {SITE.name}
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "center", padding: "0 80px" }}>
          <div style={{ display: "flex", fontSize: 88, lineHeight: 1.1 }}>{SITE.headline}</div>
        </div>
        <div
          style={{
            display: "flex",
            margin: "0 80px",
            padding: "36px 0 48px",
            borderTop: `4px dashed ${FIELD}`,
            color: MUTED,
            fontSize: 30,
          }}
        >
          {`A portfolio project by ${SITE.author.name}, ${SITE.author.role}`}
        </div>
      </div>
    ),
    size,
  );
}
