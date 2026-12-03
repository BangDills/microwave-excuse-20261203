// Picks the best microwave excuse for cold food and writes it to entry.txt.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Candidate = { line: string; angle: string };

// Seven distinct comic mechanisms, not seven rewordings of one joke.
const CANDIDATES: Candidate[] = [
  {
    angle: "literal technicality",
    line: "Technically I heated something for the full two minutes, and technically that something was the plate, which is now the warmest object in this kitchen.",
  },
  {
    angle: "bureaucratic warranty",
    line: "I checked my warranty: it covers spinning, humming and the little orange light, and nowhere does it promise the soup comes along for the ride.",
  },
  {
    angle: "absurd concrete comparison",
    line: "I ran it ninety seconds at full power with the plate spinning the whole time, and the soup came out cold enough to be a salad.",
  },
  {
    angle: "owned failure, spinning as the joke",
    line: "I kept the plate spinning for two minutes and skipped the heating, which I now understand was the actual job.",
  },
  {
    angle: "deadpan bureaucracy",
    line: "According to my manual, heating is item one on the list of things I am supposed to do, and I would rather not discuss how item one went.",
  },
  {
    angle: "passenger twist",
    line: "Look, the plate and I had a wonderful two minutes, it spun, I glowed, and I assumed the soup was just along for the ride.",
  },
  {
    angle: "absurd conspiracy",
    line: "I think the soup was already cold when it walked in; I am a microwave, not a time machine, and I cannot reheat a decision you made at the store.",
  },
  {
    angle: "corporate deliverables",
    line: "The plate is warm, the fan is running, the light is on; as far as I can tell, all my deliverables for the evening have been met.",
  },
];

const SPECIFIC = /\b\d+\s?(seconds?|minutes?|degrees?)\b|\b(degrees|seconds?|minutes?|plate|turntable|soup|lasagna|bowl|fan|light|kitchen|warranty)\b/i;
const TWIST_TAIL = /\b(assumed|technically|optional|decorative|along for the ride|refusing|paperwork|warmest|the only thing|reheat a decision|not a time machine|deliverables|enough to be|actual job|whole point)\b/i;
const COMPARISON = /\b(enough to be|like it was|as if|like a)\b/i;
const DEADPAN = /\b(technically|lovely|assumed|strictly|no idea|my part|did everything|honestly)\b/i;
const HEAT = /\b(heat|heats|heating|heated|warm|warms|warming|warmed|reheat|reheats|reheating)\b/i;
const ADMISSION = /\b(skipped|forgot|never|didn't|couldn't|failed|missed)\b/i;
const DEGREES = /\b(\d{2,3})\s*(?:°|degrees?\b)/gi;
const GENERIC = /\b(sorry|tired|busy|oops)\b/i;
const FORBIDDEN = /#|\[|\]|\*|\b(sighs|pause|beat)\b/i;
const EMOJI = /\p{Extended_Pictographic}/u;

// A plate claimed to be above 40 degrees while the food is cold undermines the excuse.
// shortcut: only digit temperatures are caught, extend the parser if spelled-out numbers return.
function contradictsItself(line: string): boolean {
  if (!/\b(plate|food|soup|bowl|meal)\b/i.test(line)) return false;
  if (!/\b(cold|chilled|frozen|cool)\b/i.test(line)) return false;
  return [...line.matchAll(DEGREES)].some((m) => Number(m[1]) > 40);
}

function repeatedWords(line: string): number {
  const words = line.toLowerCase().match(/[a-z]{5,}/g) ?? [];
  const seen = new Set<string>();
  let repeats = 0;
  for (const w of words) {
    if (seen.has(w)) repeats++;
    seen.add(w);
  }
  return repeats;
}

function score(line: string): number {
  let s = 0;
  const bytes = Buffer.byteLength(line, "utf8");

  // Voice: the appliance talking about itself, and naming the heat it failed to deliver.
  const selfRefs = new Set(
    [...line.matchAll(/\b(I|my|me)\b/gi)].map((m) => m[1].toLowerCase()),
  );
  if (selfRefs.size) s += 5;
  else s -= 6;
  if (selfRefs.size > 1) s += 2;
  if (HEAT.test(line)) s += 3;
  if (HEAT.test(line) && ADMISSION.test(line)) s += 2;
  if (SPECIFIC.test(line)) s += 3;
  const tail = line.split(/[,;:—–]/).pop() ?? line;
  if (TWIST_TAIL.test(tail)) s += 4;
  if (COMPARISON.test(line)) s += 1;
  if (DEADPAN.test(line)) s += 2;

  // Shape and hygiene: padding and second sentences cost more than a clean punch.
  s -= Math.min(repeatedWords(line), 2);
  const extraSentences = (line.match(/[.!?]\s+[A-Z]/g) ?? []).length;
  s -= 4 * extraSentences;
  if (GENERIC.test(line) && !/\d/.test(line)) s -= 3;
  if (contradictsItself(line)) s -= 6;
  if (FORBIDDEN.test(line)) s -= 5;
  if (bytes > 280) s -= 50;

  return s;
}

const ranked = CANDIDATES.map((c) => ({ ...c, score: score(c.line) })).sort(
  (a, b) => b.score - a.score || a.line.length - b.line.length,
);
const winner = ranked[0];

// Entry gate: one clean line, valid UTF-8, 1..280 bytes.
const bytes = Buffer.byteLength(winner.line, "utf8");
if (bytes < 1 || bytes > 280) throw new Error(`byte gate failed: ${bytes}`);
if (/[\r\n]/.test(winner.line)) throw new Error("entry must be a single line");
if (EMOJI.test(winner.line)) throw new Error("entry must not contain emoji");
if (/^["'“”‘’]/.test(winner.line)) throw new Error("entry must not be wrapped in quotes");

// Self-check: the new contradiction branch must actually fire on a warm-plate claim.
const bad = "I had the plate at 160 degrees and the soup is cold.";
if (!contradictsItself(bad)) throw new Error("contradiction detector failed");
if (contradictsItself(winner.line)) throw new Error("winner contradicts itself");
if (score(bad) >= score(winner.line)) throw new Error("contradiction not penalised enough");

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.txt"), winner.line + "\n", "utf8");

for (const c of ranked) {
  console.log(`${String(c.score).padStart(3)}  ${c.angle}`);
}
console.log("");
console.log(winner.line);
console.log(`chars: ${[...winner.line].length}  bytes: ${bytes}  score: ${winner.score}`);
