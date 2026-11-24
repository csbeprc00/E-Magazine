// Many designed PDFs (Calibri, Illustrator exports) store letter pairs such as "ti", "tt", "ft" as one
// ligature glyph without a text mapping, so extracted text shows "registra�on" instead of
// "registration". This module guesses the missing letters.

const CANDIDATES = ["ti", "tt", "tti", "ft", "tf", "fi", "fl", "ff", "ffi", "ffl", "f", "t"];

// Common words that do NOT use "ti" (the default guess). Words using "ti" need not be listed.
const KNOWN = new Set(
  `battery batteries committee committees better newsletter newsletters setting settings meeting meetings attract
attracted attracting attraction attractive attention matter matters little pattern patterns submitted written bottom
button letter letters settle settled settlement settlements kilowatt kilowatts megawatt megawatts gigawatt gigawatts
watt watts scatter scattered shuttle putting getting cutting fitting fitted emitted emitting permitted committed
commitment commitments transmitted transmitting transmitter admitted attack attempt attempts attend attended attendance
attach attached attain attained after afterwards shift shifting shifted shifts often rooftop rooftops soft software
draft drafted drafting craft aircraft gift left lift lifted swift swiftly platform platforms outfit
effective effectively effectiveness effect effects efficient efficiency efficiently inefficient inefficiency offer offers
offered office offices officer officers official officials staff tariff tariffs difference differences different
differently sufficient insufficient traffic affordable affordability effort efforts affect affected affecting buffer
offshore coefficient diffusion suffer suffering identify identified identification identifies identifying scientific
scientifically significant significantly specific specifically specification specifications certified certification
classified modified modification qualified justified simplified diversified diversification benefit benefits beneficial
profit profits profitable profitability deficit deficits field fields file files final finally finance finances
financial financing find finding findings fire firm firms first fiscal five fix fixed flow flows fleet fleets flexible
flexibility floating flywheel flywheels fluctuation fluctuations fly flood floods flooding flat flame inflation conflict
conflicts reflect reflects reflected influence influences influenced fluid flux overflow inflow outflow airflow
workflow fuel-efficient pacific traffic magnificent artificial artificially beneficiaries sacrifice sacrifices
afford afforded offset offsets shortfall shortfalls footfall rainfall windfall landfill landfills refill retrofit
retrofitting retrofitted kerosene settler bottleneck bottlenecks lottery pattern utter utterly mutton cottage
gutter butterfly littoral attribute attributes attributed attributable attire attorney attest attested battle battles
cattle kettle bottle bottles bottling shutter shutters fiftieth fifth fifty fifteen fiber fibre fibers figure
figures filter filters filtered filtration finish finished fine fines financed infinite infinitely profile profiles
proficient deficient efficiency-first fission confident confidence configure configuration certificate certificates
sufficiently clarified intensified intensify quantified quantify unified notified notification ratified ratification
electrified electrification amplified amplifier verified verification gasification liquefied liquefaction
flare flaring flagship flash flexibly flight flights floor floors flourish flown fluorescent reflection inflexible
fluctuate fluctuating affiliated affiliation affirm affirmed afloat offline offloading suffice staffed staffing
traffic-related stiff stiffness cliff tariff-based effluent effluents differ differs differed differing differential`
    .split(/\s+/)
    .filter(Boolean),
);

const WORD_RE = /[A-Za-z�]+/g;

/** Repairs words containing U+FFFD using words seen elsewhere in the same document plus a small dictionary. */
export function makeLigatureFixer(fullText: string) {
  const vocab = new Map<string, number>();
  for (const w of fullText.match(/[A-Za-z]+/g) || []) {
    const k = w.toLowerCase();
    vocab.set(k, (vocab.get(k) || 0) + 1);
  }
  const cache = new Map<string, string>();

  function fixWord(word: string): string {
    if (!word.includes("�")) return word;
    const cached = cache.get(word);
    if (cached) return cached;
    const parts = word.split("�");
    const holes = parts.length - 1;
    let best = word.replace(/�/g, "ti");
    let bestScore = -1;
    if (holes <= 3) {
      const combos = (n: number): string[][] =>
        n === 0 ? [[]] : combos(n - 1).flatMap((c) => CANDIDATES.map((x) => [...c, x]));
      for (const combo of combos(holes)) {
        let w = parts[0];
        combo.forEach((c, i) => (w += c + parts[i + 1]));
        const k = w.toLowerCase();
        let score = (vocab.get(k) || 0) * 10 + (KNOWN.has(k) ? 50 : 0);
        // tiny preference for the most common ligature when nothing else decides
        score += combo.every((c) => c === "ti") ? 1 : 0;
        if (score > bestScore) {
          bestScore = score;
          best = w;
        }
      }
    }
    // keep original capitalisation of the first letter
    cache.set(word, best);
    return best;
  }

  return (text: string) => text.replace(WORD_RE, fixWord).replace(/�/g, "");
}
