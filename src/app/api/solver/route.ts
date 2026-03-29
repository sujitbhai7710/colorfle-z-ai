import { NextRequest, NextResponse } from 'next/server';
import { checkGuess, getAllCombinations, getCombinationTargetColor } from '@/lib/colorfle';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { guesses, mode } = body;

    // mode defaults to 0 (normal)
    const gameMode = mode || 0;

    if (!guesses || !Array.isArray(guesses) || guesses.length === 0) {
      return NextResponse.json(
        { error: 'Please provide at least one guess with feedback' },
        { status: 400 }
      );
    }

    // Validate each guess
    for (const guess of guesses) {
      if (!guess.colors || !guess.feedback) {
        return NextResponse.json(
          { error: 'Each guess must have colors and feedback' },
          { status: 400 }
        );
      }
      if (guess.colors.length !== 3 || guess.feedback.length !== 3) {
        return NextResponse.json(
          { error: 'Normal mode requires 3 colors and 3 feedback items' },
          { status: 400 }
        );
      }
      for (const color of guess.colors) {
        if (typeof color !== 'number' || color < 0 || color > 19) {
          return NextResponse.json(
            { error: 'Color indices must be between 0 and 19' },
            { status: 400 }
          );
        }
      }
      for (const f of guess.feedback) {
        if (!['green', 'yellow', 'gray'].includes(f)) {
          return NextResponse.json(
            { error: 'Feedback must be green, yellow, or gray' },
            { status: 400 }
          );
        }
      }
    }

    // Get all possible combinations and filter
    let possibilities = getAllCombinations(gameMode);

    // Apply each guess's feedback to progressively narrow down
    for (const guess of guesses) {
      possibilities = possibilities.filter(answer =>
        checkGuess(guess.colors, answer, guess.feedback)
      );
    }

    // Build result with target colors for each possibility (limit to 100 for performance)
    const maxResults = Math.min(possibilities.length, 100);
    const results = possibilities.slice(0, maxResults).map(combo => {
      const target = getCombinationTargetColor(combo, gameMode);
      return {
        colors: combo,
        targetColor: target
      };
    });

    return NextResponse.json({
      totalPossibilities: possibilities.length,
      showing: maxResults,
      results,
      allPossibilities: possibilities.length <= 100 ? possibilities : undefined
    });
  } catch (error) {
    console.error('Error solving:', error);
    return NextResponse.json(
      { error: 'Failed to solve puzzle' },
      { status: 500 }
    );
  }
}
