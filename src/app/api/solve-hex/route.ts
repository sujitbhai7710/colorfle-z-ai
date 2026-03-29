import { NextRequest, NextResponse } from 'next/server';
import { solveFromHex, solveFromHexTopN, hexToRgb, COLORS, COLOR_NAMES, WEIGHTS } from '@/lib/colorfle';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { hex } = body;

    if (!hex || typeof hex !== 'string') {
      return NextResponse.json(
        { error: 'Please provide a hex color code (e.g. #8ce874)' },
        { status: 400 }
      );
    }

    // Validate hex format
    const hexPattern = /^#?([a-f\d]{3}|[a-f\d]{6})$/i;
    if (!hexPattern.test(hex)) {
      return NextResponse.json(
        { error: 'Invalid hex format. Use format like #8ce874 or #abc' },
        { status: 400 }
      );
    }

    // Normalize hex
    const normalizedHex = hex.startsWith('#') ? hex : `#${hex}`;
    const fullHex = normalizedHex.length === 4
      ? `#${normalizedHex[1]}${normalizedHex[1]}${normalizedHex[2]}${normalizedHex[2]}${normalizedHex[3]}${normalizedHex[3]}`
      : normalizedHex;

    // Solve
    const best = solveFromHex(fullHex);
    const topMatches = solveFromHexTopN(fullHex, 5);

    const inputRgb = hexToRgb(fullHex);

    return NextResponse.json({
      input: {
        hex: fullHex,
        rgb: inputRgb,
      },
      bestMatch: {
        colors: best.colors.map((ci, i) => ({
          index: ci,
          name: best.colorNames[i],
          hex: best.colorHexes[i],
          weight: WEIGHTS[0][i],
        })),
        targetColor: {
          rgb: best.targetColor,
          hex: best.targetHex,
        },
        similarity: best.similarity,
      },
      topMatches: topMatches.map(match => ({
        colors: match.colors.map((ci, i) => ({
          index: ci,
          name: match.colorNames[i],
          hex: match.colorHexes[i],
        })),
        targetColor: {
          rgb: match.targetColor,
          hex: match.targetHex,
        },
        similarity: match.similarity,
      })),
    });
  } catch (error) {
    console.error('Error solving from hex:', error);
    return NextResponse.json(
      { error: 'Failed to solve color' },
      { status: 500 }
    );
  }
}
