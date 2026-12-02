import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";

export async function GET(request: NextRequest) {
  const sizeParam = request.nextUrl.searchParams.get("size");
  const size = sizeParam === "512" ? 512 : 192;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#0F172A",
        }}
      >
        <div
          style={{
            fontSize: Math.round(size * 0.42),
            fontWeight: 800,
            color: "#10B981",
            letterSpacing: "-0.04em",
            lineHeight: 1,
          }}
        >
          HR
        </div>
        <div
          style={{
            fontSize: Math.round(size * 0.12),
            fontWeight: 700,
            color: "#F8FAFC",
            marginTop: Math.round(size * 0.04),
            letterSpacing: "0.1em",
          }}
        >
          PRO
        </div>
      </div>
    ),
    {
      width: size,
      height: size,
    }
  );
}