import { NextResponse } from 'next/server';
import { getPuzzleAnswer, getNextResetTime, getPuzzleNumber } from '@/lib/colorfle';

export async function GET() {
  try {
    const now = new Date();
    const answer = getPuzzleAnswer(now, 0);
    const nextReset = getNextResetTime(now);
    const puzzleNumber = getPuzzleNumber(now);

    return NextResponse.json({
      puzzleNumber,
      mode: answer.mode,
      colors: answer.colors.map((idx, i) => ({
        index: idx,
        name: answer.colorNames[i],
        hex: answer.colorHexes[i]
      })),
      targetColor: {
        rgb: answer.targetColor,
        hex: answer.targetHex
      },
      countdown: {
        nextResetTimestamp: nextReset,
        nextResetDate: new Date(nextReset).toISOString()
      },
      date: now.toISOString().split('T')[0]
    });
  } catch (error) {
    console.error('Error calculating answer:', error);
    return NextResponse.json(
      { error: 'Failed to calculate answer' },
      { status: 500 }
    );
  }
}
