import React from "react";

export type TonbytFeatureArtVariant = "core" | "vault" | "founders";

type Props = {
  variant: TonbytFeatureArtVariant;
  tier?: "spark" | "pulse" | "orbit" | "nova";
  className?: string;
};

/**
 * Original TONBYT feature artwork.
 * Shared geometry, lighting, orbit language and blue/cyan material treatment
 * keep Core, Vault and achievement art in one visual family.
 */
export function TonbytFeatureArt({ variant, tier = "spark", className = "" }: Props) {
  return (
    <div className={`tonbyt-feature-art tonbyt-feature-art--${variant} tonbyt-feature-art--${tier} ${className}`} aria-hidden="true">
      <svg viewBox="0 0 160 136" focusable="false">
        <ellipse className="tonbyt-feature-art__orbit" cx="80" cy="70" rx="65" ry="25" />
        <ellipse className="tonbyt-feature-art__orbit tonbyt-feature-art__orbit--tilt" cx="80" cy="70" rx="49" ry="39" />
        <circle className="tonbyt-feature-art__halo" cx="80" cy="67" r="43" />
        {variant === "core" && (
          <g className="tonbyt-feature-art__object">
            <path className="tonbyt-feature-art__shadow" d="M80 22 111 40V78L80 96 49 78V40Z" />
            <path className="tonbyt-feature-art__face" d="M80 29 104 43V74L80 88 56 74V43Z" />
            <path className="tonbyt-feature-art__highlight" d="m80 29 24 14-24 14-24-14Z" />
            <path className="tonbyt-feature-art__mark" d="M80 48v25m-9-16 9 9 10-12" />
          </g>
        )}
        {variant === "vault" && (
          <g className="tonbyt-feature-art__object">
            <path className="tonbyt-feature-art__shadow" d="M43 55 80 37 117 55 113 96 80 113 47 96Z" />
            <path className="tonbyt-feature-art__face" d="M48 57 80 42 112 57V91L80 108 48 91Z" />
            <path className="tonbyt-feature-art__highlight" d="m48 57 32 16 32-16M80 73v35" />
            <path className="tonbyt-feature-art__ribbon" d="M73 43 87 43 87 106 73 106Z" />
            <path className="tonbyt-feature-art__lid" d="M42 48 80 30 118 48 80 67Z" />
            <path className="tonbyt-feature-art__spark" d="M80 22v-9m-4 5h8" />
          </g>
        )}
        {variant === "founders" && (
          <g className="tonbyt-feature-art__object">
            <path className="tonbyt-feature-art__shadow" d="M49 39h62l-7 36-24 22-24-22Z" />
            <path className="tonbyt-feature-art__face" d="M54 43h52l-7 30-19 18-19-18Z" />
            <path className="tonbyt-feature-art__highlight" d="M54 43 67 62 80 43 93 62 106 43" />
            <path className="tonbyt-feature-art__mark" d="M67 78h26" />
            <path className="tonbyt-feature-art__base" d="M62 98h36l8 9H54Z" />
          </g>
        )}
        <circle className="tonbyt-feature-art__star" cx="29" cy="43" r="2.5" />
        <circle className="tonbyt-feature-art__star tonbyt-feature-art__star--small" cx="127" cy="87" r="2" />
      </svg>
    </div>
  );
}
