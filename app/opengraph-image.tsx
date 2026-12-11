import { ImageResponse } from "next/og";

export const alt = "Binder de photocards K-pop | My K-pop Binder";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "72px 80px",
          background: "#fffdf5",
          color: "#1c1420",
        }}
      >
        <div style={{ display: "flex", width: 120, height: 10, borderRadius: 99, background: "#e85d9a", marginBottom: 36 }} />
        <div style={{ display: "flex", fontSize: 78, fontWeight: 800, letterSpacing: -2, lineHeight: 1 }}>
          My K-pop Binder
        </div>
        <div style={{ display: "flex", marginTop: 22, fontSize: 36, fontWeight: 700, color: "#8C659C" }}>
          Binder digital de photocards K-pop
        </div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 28, fontWeight: 600, maxWidth: 920, lineHeight: 1.35 }}>
          Colección, álbumes, WTS/WTT y comunidad. De fans para fans.
        </div>
      </div>
    ),
    { ...size },
  );
}
