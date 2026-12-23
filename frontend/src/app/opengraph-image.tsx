import { ImageResponse } from "next/og";
import { SITE } from "@/lib/site";

export const alt = "Dispatch, a portfolio project by Mekolle Ashley";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#1f4d3a",
          color: "#ffffff",
          padding: "72px 80px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 44, fontWeight: 700 }}>Dispatch</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 68, fontWeight: 700, lineHeight: 1.1 }}>
            {SITE.headline}
          </div>
          <div style={{ display: "flex", marginTop: 28, fontSize: 30, opacity: 0.8 }}>
            Nothing runs until you approve it. Real Gmail sending.
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 30, opacity: 0.9 }}>
          Designed and built by {SITE.author.name}, {SITE.author.role}
        </div>
      </div>
    ),
    size,
  );
}
