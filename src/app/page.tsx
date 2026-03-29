'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Clock,
  Palette,
  Trophy,
  History,
  RotateCcw,
  Check,
  ChevronRight,
  ArrowRight,
  Sparkles,
  Target,
  Eye,
  EyeOff,
  Copy,
  CheckCircle2,
  Wand2,
  Zap,
  Info,
  ExternalLink,
  PartyPopper,
  RefreshCw,
} from 'lucide-react';

// ============================================================
// TYPES
// ============================================================

interface ColorInfo {
  index: number;
  name: string;
  hex: string;
  weight?: number;
}

interface AnswerResponse {
  puzzleNumber: number;
  mode: number;
  colors: ColorInfo[];
  targetColor: {
    rgb: { r: number; g: number; b: number };
    hex: string;
  };
  countdown: {
    nextResetTimestamp: number;
    nextResetDate: string;
  };
  date: string;
}

interface ArchiveEntry {
  puzzleNumber: number;
  date: string;
  colors: ColorInfo[];
  targetColor: { rgb: { r: number; g: number; b: number }; hex: string };
}

interface ArchiveResponse {
  totalDays: number;
  archive: ArchiveEntry[];
}

interface SolveHexResponse {
  input: { hex: string; rgb: { r: number; g: number; b: number } };
  bestMatch: {
    colors: ColorInfo[];
    targetColor: { rgb: { r: number; g: number; b: number }; hex: string };
    similarity: number;
  };
  topMatches: Array<{
    colors: ColorInfo[];
    targetColor: { rgb: { r: number; g: number; b: number }; hex: string };
    similarity: number;
  }>;
}

interface EliminationResult {
  totalPossibilities: number;
  showing: number;
  results: Array<{
    colors: number[];
    targetColor: { hex: string; rgb: { r: number; g: number; b: number } };
  }>;
}

type Feedback = 'green' | 'yellow' | 'gray';

interface GuessWithFeedback {
  colors: number[];
  feedback: (Feedback | null)[];
}

interface UnifiedSuggestion {
  colors: number[];
  colorNames: string[];
  colorHexes: string[];
  targetHex: string;
  targetRgb: { r: number; g: number; b: number };
  similarity?: number;
}

// ============================================================
// CONSTANTS
// ============================================================

const COLORS: string[] = [
  "#FFFFFF", "#FFFAC8", "#FABEBE", "#AAFFC3", "#E6BEFF",
  "#46F0F0", "#FFE119", "#BCF60C", "#F58231", "#3CB44B",
  "#F032E6", "#808000", "#008080", "#9A6324", "#E6194B",
  "#4363D8", "#911EB4", "#800000", "#000075", "#000000"
];

const COLOR_NAMES: string[] = [
  "White", "Light Yellow", "Pink", "Light Green", "Lavender",
  "Cyan", "Yellow", "Lime", "Orange", "Green",
  "Magenta", "Olive", "Teal", "Brown", "Red",
  "Blue", "Purple", "Maroon", "Navy", "Black"
];

const WEIGHTS = [0.5, 0.34, 0.16];

// ============================================================
// UTILITY FUNCTIONS
// ============================================================

function getContrastColor(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? '#000000' : '#FFFFFF';
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return '00:00:00';
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  const seconds = Math.floor((ms % (1000 * 60)) / 1000);
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

function isValidHex(hex: string): boolean {
  return /^#?([a-f\d]{3}|[a-f\d]{6})$/i.test(hex);
}

function normalizeHex(hex: string): string {
  let h = hex.startsWith('#') ? hex : `#${hex}`;
  if (h.length === 4) {
    h = `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}`;
  }
  return h.toLowerCase();
}

// ============================================================
// CUSTOM HOOKS
// ============================================================

function useCountdown(targetTimestamp: number) {
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    const update = () => {
      const diff = targetTimestamp - Date.now();
      setTimeLeft(formatCountdown(diff));
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [targetTimestamp]);

  return timeLeft;
}

// ============================================================
// TODAY'S ANSWER TAB
// ============================================================

function TodaysAnswerTab() {
  const [answer, setAnswer] = useState<AnswerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch('/api/answer')
      .then(res => res.json())
      .then(data => {
        setAnswer(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const timeLeft = useCountdown(answer?.countdown?.nextResetTimestamp || 0);

  const handleCopyHex = useCallback((hex: string) => {
    navigator.clipboard.writeText(hex);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64 mx-auto" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <Skeleton key={i} className="h-48 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (!answer) {
    return (
      <Card className="border-destructive/50">
        <CardContent className="p-8 text-center">
          <p className="text-destructive">Failed to load today&apos;s answer. Please try again.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Puzzle Number & Countdown */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-500" />
            <span className="text-sm font-medium text-muted-foreground">Puzzle</span>
          </div>
          <Badge variant="secondary" className="text-lg px-4 py-1 font-bold">
            #{answer.puzzleNumber}
          </Badge>
          <Badge variant="outline" className="text-xs">
            {formatDate(answer.date)}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Next puzzle in</span>
          <Badge variant="outline" className="font-mono text-lg px-3 py-1">
            {timeLeft}
          </Badge>
        </div>
      </div>

      <Separator />

      {/* Answer Colors */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Palette className="h-5 w-5 text-muted-foreground" />
          <h3 className="text-lg font-semibold">Answer Colors</h3>
        </div>
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          {answer.colors.map((color, i) => (
            <div
              key={i}
              className="group relative rounded-2xl overflow-hidden shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
            >
              <div
                className="aspect-square"
                style={{ backgroundColor: color.hex }}
              />
              <div className="absolute inset-0 flex flex-col items-center justify-end pb-3"
                style={{
                  background: 'linear-gradient(to top, rgba(0,0,0,0.5), transparent)',
                }}
              >
                <span
                  className="text-xs font-medium px-2 py-0.5 rounded-full mb-1"
                  style={{
                    backgroundColor: 'rgba(0,0,0,0.3)',
                    color: '#fff',
                  }}
                >
                  {color.name}
                </span>
                <span
                  className="font-mono text-xs"
                  style={{
                    backgroundColor: 'rgba(0,0,0,0.3)',
                    color: '#fff',
                    padding: '1px 6px',
                    borderRadius: '4px',
                  }}
                >
                  {color.hex}
                </span>
              </div>
              {/* Weight badge */}
              <div className="absolute top-2 right-2">
                <span
                  className="text-xs font-bold px-1.5 py-0.5 rounded-md"
                  style={{
                    backgroundColor: 'rgba(0,0,0,0.4)',
                    color: '#fff',
                  }}
                >
                  {Math.round(WEIGHTS[i] * 100)}%
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Target Color (Mixed Result) */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Target className="h-5 w-5 text-muted-foreground" />
          <h3 className="text-lg font-semibold">Target Color (Mixed Result)</h3>
        </div>
        <Card className="overflow-hidden border-2 border-dashed border-muted-foreground/20">
          <CardContent className="p-0">
            <div className="flex flex-col sm:flex-row">
              {/* Big color swatch */}
              <div className="relative sm:w-64 flex-shrink-0">
                {!revealed ? (
                  <div
                    className="aspect-square sm:aspect-auto sm:h-full flex items-center justify-center cursor-pointer transition-all hover:opacity-90"
                    style={{
                      backgroundColor: answer.targetColor.hex,
                      filter: 'blur(30px) brightness(0.7)',
                      minHeight: '200px',
                    }}
                    onClick={() => setRevealed(true)}
                  >
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                      <div className="bg-background/80 backdrop-blur-sm rounded-full p-4 shadow-lg">
                        <EyeOff className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <span className="text-sm font-medium text-background/90 bg-background/40 backdrop-blur-sm px-3 py-1 rounded-full">
                        Click to reveal
                      </span>
                    </div>
                  </div>
                ) : (
                  <div
                    className="aspect-square sm:aspect-auto sm:h-full cursor-pointer transition-all"
                    style={{
                      backgroundColor: answer.targetColor.hex,
                      minHeight: '200px',
                    }}
                    onClick={() => setRevealed(false)}
                  >
                    <div className="absolute top-3 right-3">
                      <div className="bg-background/60 backdrop-blur-sm rounded-full p-1.5">
                        <Eye className="h-4 w-4" style={{ color: getContrastColor(answer.targetColor.hex) }} />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Color details */}
              <div className="flex-1 p-6 space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Mixed Target Color</p>
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-lg border shadow-sm"
                      style={{ backgroundColor: answer.targetColor.hex }}
                    />
                    <span className="font-mono text-2xl font-bold">{answer.targetColor.hex}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => handleCopyHex(answer.targetColor.hex)}
                    >
                      {copied ? <CheckCircle2 className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>

                <Separator />

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Red</p>
                    <p className="text-xl font-bold text-red-500">{answer.targetColor.rgb.r}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Green</p>
                    <p className="text-xl font-bold text-green-500">{answer.targetColor.rgb.g}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Blue</p>
                    <p className="text-xl font-bold text-blue-500">{answer.targetColor.rgb.b}</p>
                  </div>
                </div>

                <Separator />

                <div>
                  <p className="text-xs text-muted-foreground mb-2">Mixing Formula</p>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {answer.colors.map((c, i) => (
                      <div key={i} className="flex items-center gap-1.5">
                        {i > 0 && <ArrowRight className="h-3 w-3 text-muted-foreground" />}
                        <div className="flex items-center gap-1 bg-muted rounded-md px-2 py-1">
                          <div className="w-3 h-3 rounded-sm border" style={{ backgroundColor: c.hex }} />
                          <span className="font-medium">{c.name}</span>
                          <span className="text-muted-foreground">({Math.round(WEIGHTS[i] * 100)}%)</span>
                        </div>
                      </div>
                    ))}
                    <ArrowRight className="h-3 w-3 text-muted-foreground" />
                    <div
                      className="flex items-center gap-1 rounded-md px-2 py-1 text-white font-medium"
                      style={{ backgroundColor: answer.targetColor.hex, color: getContrastColor(answer.targetColor.hex) }}
                    >
                      <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: answer.targetColor.hex, border: '1px solid rgba(128,128,128,0.3)' }} />
                      Target
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ============================================================
// ARCHIVE TAB
// ============================================================

function ArchiveTab() {
  const [archive, setArchive] = useState<ArchiveResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    fetch(`/api/archive?days=${days}`, { signal: controller.signal })
      .then(res => res.json())
      .then(data => {
        if (!cancelled) {
          setArchive(data);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError' && !cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [days]);

  const handleDaysChange = (d: number) => {
    setLoading(true);
    setDays(d);
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-muted-foreground" />
          <h3 className="text-lg font-semibold">Puzzle Archive</h3>
          <Badge variant="secondary" className="text-xs">
            {archive?.totalDays || 0} puzzles
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          {[7, 30, 90, 365].map(d => (
            <Button
              key={d}
              variant={days === d ? 'default' : 'outline'}
              size="sm"
              onClick={() => handleDaysChange(d)}
              className="text-xs"
            >
              {d}d
            </Button>
          ))}
        </div>
      </div>

      {/* Archive List */}
      <ScrollArea className="max-h-[600px]">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map(i => (
              <Skeleton key={i} className="h-20 rounded-xl" />
            ))}
          </div>
        ) : archive && archive.archive.length > 0 ? (
          <div className="space-y-3">
            {archive.archive.map((entry) => (
              <Card key={entry.puzzleNumber} className="hover:shadow-md transition-shadow overflow-hidden">
                <CardContent className="p-4">
                  <div className="flex items-center gap-4">
                    {/* Date & Puzzle Number */}
                    <div className="flex-shrink-0 w-20 text-center">
                      <p className="text-xs text-muted-foreground">
                        {new Date(entry.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </p>
                      <p className="text-sm font-bold">#{entry.puzzleNumber}</p>
                    </div>

                    {/* Separator */}
                    <Separator orientation="vertical" className="h-10" />

                    {/* Color Swatches */}
                    <div className="flex items-center gap-2 flex-1">
                      {entry.colors.map((color, i) => (
                        <div key={i} className="flex items-center gap-2">
                          {i > 0 && <ChevronRight className="h-3 w-3 text-muted-foreground flex-shrink-0" />}
                          <div className="flex items-center gap-2">
                            <div
                              className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg border shadow-sm flex-shrink-0"
                              style={{ backgroundColor: color.hex }}
                            />
                            <span className="text-xs sm:text-sm font-medium hidden sm:inline">
                              {color.name}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Target Color */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <ArrowRight className="h-3 w-3 text-muted-foreground hidden sm:block" />
                      <div className="flex items-center gap-2">
                        <div
                          className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg border shadow-sm flex-shrink-0"
                          style={{ backgroundColor: entry.targetColor.hex }}
                        />
                        <span className="font-mono text-xs hidden sm:inline text-muted-foreground">
                          {entry.targetColor.hex}
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              No archive data available.
            </CardContent>
          </Card>
        )}
      </ScrollArea>
    </div>
  );
}

// ============================================================
// UNIFIED SOLVER TAB (Hex Solver + Eliminator)
// ============================================================

function SolverTab() {
  // Section A: Color input state
  const [hexInput, setHexInput] = useState('');
  const [solving, setSolving] = useState(false);
  const [error, setError] = useState('');
  const [inputHex, setInputHex] = useState<string | null>(null);
  const colorPickerRef = useRef<HTMLInputElement>(null);

  // Section B: Suggestions state
  const [suggestions, setSuggestions] = useState<UnifiedSuggestion[]>([]);

  // Section C: Guesses & Feedback state
  const [guesses, setGuesses] = useState<GuessWithFeedback[]>([]);
  const [refining, setRefining] = useState(false);

  // Section D: Solved state
  const [isSolved, setIsSolved] = useState(false);

  // Check if the latest guess has all feedback set
  const latestGuessComplete = guesses.length > 0 && guesses[guesses.length - 1]!.feedback.every(f => f !== null);
  const allGuessesComplete = guesses.length > 0 && guesses.every(g => g.feedback.every(f => f !== null));
  const hasIncompleteGuesses = guesses.some(g => g.feedback.some(f => f === null));

  // --------------------------------------------------------
  // Section A: Handle solve from hex
  // --------------------------------------------------------
  const handleSolve = async () => {
    const trimmed = hexInput.trim();
    if (!trimmed || !isValidHex(trimmed)) {
      setError('Please enter a valid hex color code (e.g. #8ce874)');
      return;
    }

    setError('');
    setSolving(true);
    setIsSolved(false);
    setGuesses([]);
    setSuggestions([]);

    try {
      const normalized = normalizeHex(trimmed);
      const res = await fetch('/api/solve-hex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hex: normalized }),
      });
      const data: SolveHexResponse = await res.json();

      if (data.error) {
        setError(data.error);
      } else {
        setInputHex(data.input.hex);
        // Convert top 5 matches to UnifiedSuggestion
        const unified: UnifiedSuggestion[] = data.topMatches.slice(0, 5).map(m => ({
          colors: m.colors.map(c => c.index),
          colorNames: m.colors.map(c => c.name),
          colorHexes: m.colors.map(c => c.hex),
          targetHex: m.targetColor.hex,
          targetRgb: m.targetColor.rgb,
          similarity: m.similarity,
        }));
        setSuggestions(unified);
      }
    } catch {
      setError('Failed to connect to solver. Please try again.');
    } finally {
      setSolving(false);
    }
  };

  const handleColorPickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setHexInput(e.target.value);
    setError('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleSolve();
  };

  const handleQuickFill = (hex: string) => {
    setHexInput(hex);
    setError('');
  };

  // --------------------------------------------------------
  // Section B: Use a suggestion
  // --------------------------------------------------------
  const handleUseThis = (suggestion: UnifiedSuggestion) => {
    if (isSolved) return;
    // Add as a new guess with unset feedback
    const newGuess: GuessWithFeedback = {
      colors: [...suggestion.colors],
      feedback: [null, null, null],
    };
    setGuesses(prev => [...prev, newGuess]);
    // Hide suggestions while user sets feedback
    setSuggestions([]);
  };

  // --------------------------------------------------------
  // Section C: Cycle feedback
  // --------------------------------------------------------
  const cycleFeedback = (guessIdx: number, colorIdx: number) => {
    if (isSolved) return;

    setGuesses(prev => {
      const updated = [...prev];
      const guess = { ...updated[guessIdx]! };
      const fb = [...guess.feedback];

      const current = fb[colorIdx];
      const next: Feedback | null =
        current === null ? 'green' :
        current === 'green' ? 'yellow' :
        current === 'yellow' ? 'gray' : null;

      fb[colorIdx] = next;
      guess.feedback = fb;
      updated[guessIdx] = guess;

      // Check if this guess is now all green
      if (fb.every(f => f === 'green')) {
        setIsSolved(true);
        setSuggestions([]);
      }

      return updated;
    });
  };

  // --------------------------------------------------------
  // Refine: Run elimination solver
  // --------------------------------------------------------
  const handleRefine = async () => {
    if (!allGuessesComplete || isSolved) return;
    setRefining(true);

    try {
      // Only send guesses with complete feedback
      const apiGuesses = guesses
        .filter(g => g.feedback.every(f => f !== null))
        .map(g => ({
          colors: g.colors,
          feedback: g.feedback as Feedback[],
        }));

      const res = await fetch('/api/solver', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guesses: apiGuesses, mode: 0 }),
      });
      const data: EliminationResult = await res.json();

      if (data.totalPossibilities === 0) {
        setError('No matching combinations found. Check your feedback and try again.');
        setSuggestions([]);
      } else {
        setError('');
        // Show top 5 elimination results as suggestions
        const unified: UnifiedSuggestion[] = data.results.slice(0, 5).map(r => ({
          colors: r.colors,
          colorNames: r.colors.map(ci => COLOR_NAMES[ci] || 'Unknown'),
          colorHexes: r.colors.map(ci => COLORS[ci] || '#000000'),
          targetHex: r.targetColor.hex,
          targetRgb: r.targetColor.rgb,
        }));
        setSuggestions(unified);
      }
    } catch {
      setError('Failed to run elimination solver.');
    } finally {
      setRefining(false);
    }
  };

  // --------------------------------------------------------
  // Reset everything
  // --------------------------------------------------------
  const handleReset = () => {
    setHexInput('');
    setInputHex(null);
    setSolving(false);
    setError('');
    setSuggestions([]);
    setGuesses([]);
    setRefining(false);
    setIsSolved(false);
  };

  // --------------------------------------------------------
  // Render feedback icon
  // --------------------------------------------------------
  const renderFeedbackIndicator = (fb: Feedback | null, isActive: boolean) => {
    if (fb === 'green') return <span className="text-xl select-none">🟩</span>;
    if (fb === 'yellow') return <span className="text-xl select-none">🟨</span>;
    if (fb === 'gray') return <span className="text-xl select-none">⬜</span>;
    // Unset
    return (
      <span className={`text-sm font-medium ${isActive ? 'text-muted-foreground' : 'text-muted-foreground/60'}`}>
        ?
      </span>
    );
  };

  // --------------------------------------------------------
  // Render
  // --------------------------------------------------------
  return (
    <div className="space-y-6">
      {/* Section D: Celebration (when solved) */}
      {isSolved && (
        <Card className="border-emerald-300 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/30 dark:border-emerald-800/50 overflow-hidden relative">
          <CardContent className="p-6 text-center relative z-10">
            <div className="flex justify-center mb-3">
              <div className="bg-emerald-100 dark:bg-emerald-900/50 rounded-full p-4">
                <PartyPopper className="h-10 w-10 text-emerald-600 dark:text-emerald-400" />
              </div>
            </div>
            <h3 className="text-xl font-bold text-emerald-800 dark:text-emerald-300 mb-2">
              Solved!
            </h3>
            <p className="text-sm text-emerald-700 dark:text-emerald-400">
              You found the answer in {guesses.length} guess{guesses.length !== 1 ? 'es' : ''}.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Section A: Color Input */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <Wand2 className="h-5 w-5 text-violet-500" />
                Enter the Target Color
              </CardTitle>
              <CardDescription className="mt-1">
                Paste the hex color code from Colorfle to find the best match
              </CardDescription>
            </div>
            {guesses.length > 0 && (
              <Button variant="outline" size="sm" onClick={handleReset} className="flex-shrink-0">
                <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                Reset
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="relative">
              <input
                ref={colorPickerRef}
                type="color"
                value={hexInput.startsWith('#') && hexInput.length === 7 ? hexInput : '#ffffff'}
                onChange={handleColorPickerChange}
                className="w-14 h-14 rounded-xl border-2 border-border cursor-pointer overflow-hidden"
                style={{ padding: 0 }}
              />
            </div>
            <div className="flex-1 flex gap-2">
              <div className="flex-1 relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-mono text-sm">#</span>
                <Input
                  placeholder="e.g. 8ce874"
                  value={hexInput.startsWith('#') ? hexInput.slice(1) : hexInput}
                  onChange={(e) => {
                    setHexInput(e.target.value);
                    setError('');
                  }}
                  onKeyDown={handleKeyDown}
                  className="pl-7 font-mono text-lg"
                  disabled={solving}
                />
              </div>
              <Button
                onClick={handleSolve}
                disabled={solving || !hexInput.trim()}
                className="px-6"
              >
                {solving ? (
                  <>
                    <Sparkles className="h-4 w-4 mr-2 animate-spin" />
                    Solving...
                  </>
                ) : (
                  <>
                    <Zap className="h-4 w-4 mr-2" />
                    Solve
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Quick fill examples */}
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Try it:</span>
            <button onClick={() => handleQuickFill('8ce874')} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-muted hover:bg-muted/80 transition-colors">
              <div className="w-3 h-3 rounded-sm border" style={{ backgroundColor: '#8ce874' }} />
              <span className="font-mono">#8ce874</span>
            </button>
            <button onClick={() => handleQuickFill('e6194b')} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-muted hover:bg-muted/80 transition-colors">
              <div className="w-3 h-3 rounded-sm border" style={{ backgroundColor: '#e6194b' }} />
              <span className="font-mono">#e6194b</span>
            </button>
            <button onClick={() => handleQuickFill('4363d8')} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-muted hover:bg-muted/80 transition-colors">
              <div className="w-3 h-3 rounded-sm border" style={{ backgroundColor: '#4363d8' }} />
              <span className="font-mono">#4363d8</span>
            </button>
          </div>

          {error && (
            <p className="text-sm text-destructive flex items-center gap-1.5">
              <span className="inline-block w-1 h-1 rounded-full bg-destructive" />
              {error}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Section C: Guesses & Feedback */}
      {guesses.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              <h3 className="text-lg font-semibold">Guesses</h3>
              <Badge variant="secondary" className="text-xs">
                {guesses.length} guess{guesses.length !== 1 ? 'es' : ''}
              </Badge>
            </div>
          </div>

          <div className="space-y-3">
            {guesses.map((guess, gi) => {
              const isLatest = gi === guesses.length - 1;
              const guessComplete = guess.feedback.every(f => f !== null);
              const allGreen = guessComplete && guess.feedback.every(f => f === 'green');

              return (
                <Card key={gi} className={`overflow-hidden transition-all ${allGreen ? 'border-emerald-300 dark:border-emerald-700' : isLatest ? 'border-2 border-foreground/10' : ''}`}>
                  <CardContent className="p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-xs font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded-md">
                        #{gi + 1}
                      </span>
                      {allGreen && (
                        <Badge className="bg-emerald-500 text-white text-xs border-0">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Correct!
                        </Badge>
                      )}
                      {!guessComplete && isLatest && (
                        <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                          Click colors below to set feedback from Colorfle
                        </span>
                      )}
                    </div>

                    {/* Color blocks with feedback */}
                    <div className="flex items-center justify-center gap-3 sm:gap-4">
                      {guess.colors.map((colorIdx, ci) => {
                        const fb = guess.feedback[ci];
                        const isActive = isLatest && !isSolved;

                        return (
                          <div key={ci} className="flex flex-col items-center gap-2">
                            <button
                              onClick={() => isActive ? cycleFeedback(gi, ci) : undefined}
                              disabled={!isActive}
                              className={`
                                relative rounded-xl border-2 overflow-hidden transition-all duration-200
                                min-w-[56px] min-h-[56px] w-14 h-14 sm:w-16 sm:h-16
                                ${isActive ? 'cursor-pointer hover:scale-105 hover:shadow-lg active:scale-95' : 'cursor-default'}
                                ${fb === 'green' ? 'border-emerald-500 ring-2 ring-emerald-500/30' : ''}
                                ${fb === 'yellow' ? 'border-amber-400 ring-2 ring-amber-400/30' : ''}
                                ${fb === 'gray' ? 'border-zinc-300 dark:border-zinc-600 opacity-70' : ''}
                                ${fb === null && isActive ? 'border-dashed border-muted-foreground/30 hover:border-muted-foreground/60' : ''}
                                ${fb === null && !isActive ? 'border-border' : ''}
                              `}
                              style={{ backgroundColor: COLORS[colorIdx] }}
                              title={`Click to set feedback: ${COLOR_NAMES[colorIdx]}`}
                            >
                              {/* Feedback overlay */}
                              {fb && (
                                <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                                  {renderFeedbackIndicator(fb, isActive)}
                                </div>
                              )}
                              {fb === null && (
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <span className="text-xs font-bold bg-black/30 text-white rounded-full w-6 h-6 flex items-center justify-center">
                                    ?
                                  </span>
                                </div>
                              )}
                            </button>

                            {/* Color name */}
                            <div className="text-center">
                              <p className="text-[11px] font-medium text-foreground/80 leading-tight">
                                {COLOR_NAMES[colorIdx]}
                              </p>
                              <p className="text-[10px] font-mono text-muted-foreground leading-tight">
                                {COLORS[colorIdx]}
                              </p>
                            </div>

                            {/* Feedback label */}
                            <div className="text-[10px] text-muted-foreground h-4">
                              {fb === 'green' && <span className="text-emerald-600 dark:text-emerald-400 font-medium">🟩 Green</span>}
                              {fb === 'yellow' && <span className="text-amber-600 dark:text-amber-400 font-medium">🟨 Yellow</span>}
                              {fb === 'gray' && <span className="text-zinc-500 dark:text-zinc-400 font-medium">⬜ Gray</span>}
                              {fb === null && <span className="text-muted-foreground/50">tap</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Refine button */}
          {!isSolved && allGuessesComplete && (
            <div className="flex justify-center">
              <Button
                onClick={handleRefine}
                disabled={refining}
                size="lg"
                className="px-8"
              >
                {refining ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Refining...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    Refine
                    <ArrowRight className="h-4 w-4 ml-1" />
                  </>
                )}
              </Button>
            </div>
          )}

          {!isSolved && hasIncompleteGuesses && !allGuessesComplete && (
            <p className="text-center text-xs text-muted-foreground">
              Set feedback on all colors above to enable &quot;Refine&quot;
            </p>
          )}
        </div>
      )}

      {/* Section B: Suggestions */}
      {suggestions.length > 0 && !isSolved && (
        <div className="space-y-4">
          <Separator />

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target className="h-5 w-5 text-emerald-500" />
              <h3 className="text-lg font-semibold">
                {guesses.length === 0 ? 'Best Matches' : 'Suggestions'}
              </h3>
              <Badge variant="secondary" className="text-xs">
                {suggestions.length} result{suggestions.length !== 1 ? 's' : ''}
              </Badge>
            </div>
            {inputHex && (
              <div className="flex items-center gap-1.5">
                <div
                  className="w-5 h-5 rounded-md border shadow-sm"
                  style={{ backgroundColor: inputHex }}
                />
                <span className="text-xs font-mono text-muted-foreground">{inputHex}</span>
              </div>
            )}
          </div>

          <div className="space-y-3">
            {suggestions.map((suggestion, si) => {
              const isFirst = si === 0;

              return (
                <Card
                  key={si}
                  className={`overflow-hidden transition-all hover:shadow-lg ${
                    isFirst ? 'ring-2 ring-foreground/10 shadow-md' : ''
                  }`}
                >
                  <CardContent className="p-0">
                    <div className="flex items-stretch">
                      {/* Target color preview */}
                      <div
                        className="w-16 sm:w-20 flex-shrink-0 flex items-end justify-center relative"
                        style={{ backgroundColor: suggestion.targetHex }}
                      >
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <span
                            className="font-mono text-[9px] sm:text-[10px] font-bold text-center leading-tight"
                            style={{
                              color: getContrastColor(suggestion.targetHex),
                              textShadow: '0 1px 3px rgba(0,0,0,0.4)',
                            }}
                          >
                            {suggestion.targetHex}
                          </span>
                        </div>
                      </div>

                      {/* Color swatches */}
                      <div className="flex-1 p-3 sm:p-4">
                        <div className="flex items-center gap-2 sm:gap-3 mb-3">
                          {suggestion.colors.map((ci, j) => (
                            <div key={j} className="flex flex-col items-center gap-1">
                              <div
                                className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl border shadow-sm"
                                style={{ backgroundColor: suggestion.colorHexes[j] }}
                              />
                              <div className="text-center">
                                <p className="text-[10px] sm:text-xs font-medium leading-tight">
                                  {suggestion.colorNames[j]}
                                </p>
                                <p className="text-[9px] font-mono text-muted-foreground leading-tight">
                                  {Math.round(WEIGHTS[j] * 100)}%
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Similarity badge and Use This button */}
                        <div className="flex items-center justify-between">
                          {suggestion.similarity !== undefined ? (
                            <Badge
                              variant="secondary"
                              className={`text-xs font-bold ${
                                suggestion.similarity >= 99
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                                  : suggestion.similarity >= 95
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                                  : 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300'
                              }`}
                            >
                              {suggestion.similarity}% match
                            </Badge>
                          ) : (
                            <div />
                          )}

                          <Button
                            onClick={() => handleUseThis(suggestion)}
                            size="sm"
                            className={isFirst ? 'px-4' : 'px-3'}
                            variant={isFirst ? 'default' : 'outline'}
                          >
                            <Check className="h-3.5 w-3.5 mr-1.5" />
                            {isFirst ? 'Use This' : 'Use'}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {guesses.length === 0 && (
            <p className="text-center text-xs text-muted-foreground">
              Click &quot;Use This&quot; on the top suggestion, then enter those colors on Colorfle
            </p>
          )}
        </div>
      )}

      {/* How to use instructions */}
      <Card className="border-sky-200 bg-sky-50/50 dark:bg-sky-950/20 dark:border-sky-900/50">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <Info className="h-5 w-5 text-sky-600 dark:text-sky-400 mt-0.5 flex-shrink-0" />
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-sky-800 dark:text-sky-300">How to use</p>
              <ol className="text-xs text-sky-700 dark:text-sky-400 space-y-1 list-decimal list-inside">
                <li>Go to <a href="https://colorfle.com/" target="_blank" rel="noopener noreferrer" className="underline font-medium inline-flex items-center gap-0.5">colorfle.com <ExternalLink className="h-2.5 w-2.5" /></a> and see the target color</li>
                <li>Enter the hex code above and click <strong>Solve</strong></li>
                <li>Click <strong>&quot;Use This&quot;</strong> on the top suggestion</li>
                <li>Enter those 3 colors on Colorfle and check the feedback</li>
                <li>Click each color below to set feedback: 🟩 correct / 🟨 wrong spot / ⬜ not in answer</li>
                <li>Click <strong>Refine</strong> for the next suggestion</li>
                <li>Repeat until solved!</li>
              </ol>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ============================================================
// MAIN PAGE
// ============================================================

export default function Home() {
  return (
    <div className="min-h-screen bg-background">
      {/* Gradient Background */}
      <div className="fixed inset-0 -z-10 overflow-hidden">
        <div
          className="absolute top-0 left-1/4 w-96 h-96 rounded-full opacity-[0.07]"
          style={{
            background: 'radial-gradient(circle, #E6194B, transparent 70%)',
            filter: 'blur(80px)',
          }}
        />
        <div
          className="absolute top-1/3 right-1/4 w-96 h-96 rounded-full opacity-[0.07]"
          style={{
            background: 'radial-gradient(circle, #4363D8, transparent 70%)',
            filter: 'blur(80px)',
          }}
        />
        <div
          className="absolute bottom-0 left-1/2 w-96 h-96 rounded-full opacity-[0.05]"
          style={{
            background: 'radial-gradient(circle, #3CB44B, transparent 70%)',
            filter: 'blur(80px)',
          }}
        />
      </div>

      {/* Header */}
      <header className="border-b bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative w-10 h-10 rounded-xl overflow-hidden shadow-lg">
              <div
                className="absolute inset-0"
                style={{
                  background: 'conic-gradient(from 0deg, #E6194B, #F58231, #FFE119, #3CB44B, #46F0F0, #4363D8, #911EB4, #E6194B)',
                }}
              />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">
                Color<span className="text-transparent bg-clip-text" style={{
                  backgroundImage: 'linear-gradient(135deg, #E6194B, #F58231, #FFE119, #3CB44B, #4363D8)',
                }}>fle</span>
              </h1>
              <p className="text-[10px] text-muted-foreground leading-none tracking-wide uppercase">
                Solver & Archive
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="https://colorfle.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Play on colorfle.com →
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 py-8">
        <Tabs defaultValue="solver" className="w-full">
          <TabsList className="w-full grid grid-cols-3 mb-8">
            <TabsTrigger value="solver" className="flex items-center gap-1.5">
              <Zap className="h-4 w-4" />
              <span className="hidden sm:inline">Solver</span>
              <span className="sm:hidden">Solve</span>
            </TabsTrigger>
            <TabsTrigger value="answer" className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4" />
              <span className="hidden sm:inline">Today&apos;s Answer</span>
              <span className="sm:hidden">Answer</span>
            </TabsTrigger>
            <TabsTrigger value="archive" className="flex items-center gap-1.5">
              <History className="h-4 w-4" />
              <span className="hidden sm:inline">Archive</span>
              <span className="sm:hidden">Arc</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="solver">
            <SolverTab />
          </TabsContent>

          <TabsContent value="answer">
            <TodaysAnswerTab />
          </TabsContent>

          <TabsContent value="archive">
            <ArchiveTab />
          </TabsContent>
        </Tabs>
      </main>

      {/* Footer */}
      <footer className="border-t mt-12">
        <div className="max-w-4xl mx-auto px-4 py-6 text-center">
          <p className="text-xs text-muted-foreground">
            Colorfle Solver is an unofficial fan tool. Not affiliated with colorfle.com.
          </p>
        </div>
      </footer>
    </div>
  );
}
