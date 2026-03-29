import { NextRequest, NextResponse } from 'next/server';
import { getPuzzleAnswer, getPuzzleNumber } from '@/lib/colorfle';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const days = parseInt(searchParams.get('days') || '30', 10);
    const clampedDays = Math.min(Math.max(days, 1), 365);

    const now = new Date();
    const archive: Array<{
      puzzleNumber: number;
      date: string;
      colors: Array<{ index: number; name: string; hex: string }>;
      targetColor: { rgb: { r: number; g: number; b: number }; hex: string };
    }> = [];

    // Iterate through actual dates to stay consistent with the answer API
    for (let i = 0; i < clampedDays; i++) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);

      try {
        const answer = getPuzzleAnswer(date, 0);
        const puzzleNumber = getPuzzleNumber(date);

        archive.push({
          puzzleNumber,
          date: date.toISOString().split('T')[0],
          colors: answer.colors.map((idx, j) => ({
            index: idx,
            name: answer.colorNames[j],
            hex: answer.colorHexes[j]
          })),
          targetColor: {
            rgb: answer.targetColor,
            hex: answer.targetHex
          }
        });
      } catch {
        // Skip any puzzles that fail
      }
    }

    return NextResponse.json({
      totalDays: archive.length,
      archive
    });
  } catch (error) {
    console.error('Error generating archive:', error);
    return NextResponse.json(
      { error: 'Failed to generate archive' },
      { status: 500 }
    );
  }
}
