import sp500 from "@/data/sp500.json";
import type { AssetKind, UniverseName } from "./types";

const EXTRAS: UniverseName[] = [
  extra("APP", "AppLovin", "Information Technology"),
  extra("ARM", "Arm Holdings", "Information Technology"),
  extra("HOOD", "Robinhood Markets", "Financials"),
  extra("COIN", "Coinbase Global", "Financials"),
  extra("MSTR", "Strategy", "Information Technology"),
  extra("CRWD", "CrowdStrike", "Information Technology"),
  extra("NET", "Cloudflare", "Information Technology"),
  extra("DDOG", "Datadog", "Information Technology"),
  extra("SNOW", "Snowflake", "Information Technology"),
  extra("TEAM", "Atlassian", "Information Technology"),
  extra("DASH", "DoorDash", "Consumer Discretionary"),
  extra("RBLX", "Roblox", "Communication Services"),
  extra("SHOP", "Shopify", "Information Technology"),
  extra("MELI", "MercadoLibre", "Consumer Discretionary"),
  extra("SE", "Sea Limited", "Consumer Discretionary"),
  extra("NU", "Nu Holdings", "Financials"),
  extra("GRAB", "Grab Holdings", "Industrials"),
  extra("TSM", "Taiwan Semiconductor", "Information Technology"),
  extra("ASML", "ASML Holding", "Information Technology"),
  extra("NVO", "Novo Nordisk", "Health Care"),
  extra("SAP", "SAP", "Information Technology"),
  extra("BABA", "Alibaba", "Consumer Discretionary"),
  extra("PDD", "PDD Holdings", "Consumer Discretionary"),
  extra("JD", "JD.com", "Consumer Discretionary"),
  extra("IONQ", "IonQ", "Information Technology"),
  extra("RKLB", "Rocket Lab", "Industrials"),
  extra("ASTS", "AST SpaceMobile", "Communication Services"),
  extra("JOBY", "Joby Aviation", "Industrials"),
  extra("SOFI", "SoFi Technologies", "Financials"),
  extra("AFRM", "Affirm Holdings", "Financials"),
  extra("UPST", "Upstart Holdings", "Financials"),
  extra("HIMS", "Hims & Hers Health", "Health Care"),
  extra("DUOL", "Duolingo", "Consumer Discretionary"),
  extra("CELH", "Celsius Holdings", "Consumer Staples"),
  extra("VRT", "Vertiv Holdings", "Industrials"),
  extra("AXON", "Axon Enterprise", "Industrials"),
  extra("FIX", "Comfort Systems USA", "Industrials"),
  extra("STRL", "Sterling Infrastructure", "Industrials"),
  extra("EME", "EMCOR Group", "Industrials"),
  extra("WING", "Wingstop", "Consumer Discretionary"),
  extra("CEG", "Constellation Energy", "Utilities"),
  extra("GEV", "GE Vernova", "Industrials"),
  extra("FSLR", "First Solar", "Information Technology"),
  extra("ENPH", "Enphase Energy", "Information Technology"),
  extra("RIVN", "Rivian Automotive", "Consumer Discretionary"),
  extra("LCID", "Lucid Group", "Consumer Discretionary"),
  extra("NIO", "NIO", "Consumer Discretionary"),
  extra("U", "Unity Software", "Information Technology"),
  extra("PATH", "UiPath", "Information Technology"),
  extra("ZS", "Zscaler", "Information Technology"),
  extra("OKTA", "Okta", "Information Technology"),
  extra("MDB", "MongoDB", "Information Technology"),
  extra("CFLT", "Confluent", "Information Technology"),
  extra("TOST", "Toast", "Financials"),
  extra("ONON", "On Holding", "Consumer Discretionary"),
  extra("BE", "Bloom Energy", "Industrials"),
  extra("SMR", "NuScale Power", "Industrials"),
  extra("OKLO", "Oklo", "Utilities"),
  extra("VST", "Vistra", "Utilities"),
  extra("ALAB", "Astera Labs", "Information Technology"),
  extra("AVAV", "AeroVironment", "Industrials"),
  extra("KTOS", "Kratos Defense", "Industrials"),
  extra("NBIS", "Nebius Group", "Information Technology"),
  extra("IREN", "IREN", "Information Technology"),
  extra("CLS", "Celestica", "Information Technology"),
  extra("CRWV", "CoreWeave", "Information Technology"),
  extra("CRDO", "Credo Technology", "Information Technology"),
  extra("PLTR", "Palantir Technologies", "Information Technology"),
  extra("SMCI", "Super Micro Computer", "Information Technology"),
  extra("UBER", "Uber Technologies", "Industrials"),
  extra("ABNB", "Airbnb", "Consumer Discretionary"),
  extra("XYZ", "Block", "Financials"),
  extra("DKNG", "DraftKings", "Consumer Discretionary"),
  extra("CVNA", "Carvana", "Consumer Discretionary"),
  extra("TTD", "The Trade Desk", "Communication Services"),
  extra("BROS", "Dutch Bros", "Consumer Discretionary"),
  extra("CAVA", "CAVA Group", "Consumer Discretionary"),
  extra("CRS", "Carpenter Technology", "Materials"),
  extra("FOUR", "Shift4 Payments", "Financials"),
  extra("FTAI", "FTAI Aviation", "Industrials"),
  extra("GTLB", "GitLab", "Information Technology"),
  extra("MOD", "Modine Manufacturing", "Industrials"),
  extra("MP", "MP Materials", "Materials"),
  extra("OSCR", "Oscar Health", "Health Care"),
  extra("POWL", "Powell Industries", "Industrials"),
  extra("ROKU", "Roku", "Communication Services"),
  extra("S", "SentinelOne", "Information Technology"),
  extra("TEM", "Tempus AI", "Health Care"),
  extra("TPC", "Tutor Perini", "Industrials"),
  extra("TLN", "Talen Energy", "Utilities"),
  extra("BTC", "Bitcoin", "Digital Assets", "crypto", "BTC-USD"),
  extra("ETH", "Ethereum", "Digital Assets", "crypto", "ETH-USD"),
  extra("LTC", "Litecoin", "Digital Assets", "crypto", "LTC-USD"),
];

/** Yahoo uses dashes for share classes (BRK.B -> BRK-B). */
export function yahooSymbol(symbol: string): string {
  return symbol.trim().toUpperCase().replace(/\./g, "-");
}

function extra(
  symbol: string,
  name: string,
  sector: string,
  kind: AssetKind = "equity",
  yahoo?: string,
): UniverseName {
  return { symbol, yahoo: yahoo ?? yahooSymbol(symbol), name, sector, kind };
}

type Sp500Row = { symbol: string; name: string; sector: string };

/** Baked S&P 500 list (src/data/sp500.json), used when the live CSV is unreachable. */
export function bakedSp500(): UniverseName[] {
  return (sp500 as Sp500Row[]).map((row) => ({
    symbol: row.symbol,
    yahoo: yahooSymbol(row.symbol),
    name: row.name,
    sector: row.sector,
    kind: "equity",
  }));
}

/** Split one CSV line, honoring double-quoted fields with embedded commas. */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

/**
 * Parse the datasets/s-and-p-500-companies constituents CSV
 * (`Symbol,Security,GICS Sector,...`). Returns null when the payload does not
 * look like that file, so the caller falls back to the baked list.
 */
export function parseConstituentsCsv(csv: string): UniverseName[] | null {
  const lines = csv.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return null;
  const header = splitCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const si = header.indexOf("symbol");
  const ni = header.findIndex((h) => h === "security" || h === "name");
  const gi = header.findIndex((h) => h === "gics sector" || h === "sector");
  if (si < 0 || ni < 0) return null;
  const rows: UniverseName[] = [];
  for (const line of lines.slice(1)) {
    const cols = splitCsvLine(line);
    const symbol = (cols[si] ?? "").trim().toUpperCase();
    if (!symbol) continue;
    rows.push({
      symbol,
      yahoo: yahooSymbol(symbol),
      name: (cols[ni] ?? symbol).trim(),
      sector: (cols[gi] ?? "Unknown").trim(),
      kind: "equity",
    });
  }
  // A real constituents file has ~500 names; anything far smaller is a bad payload.
  return rows.length >= 400 ? rows : null;
}

/** S&P 500 (live if available, else baked) plus the extra growers and crypto, de-duplicated. */
export function mergeUniverse(liveSp: UniverseName[] | null): UniverseName[] {
  const base = liveSp && liveSp.length > 0 ? liveSp : bakedSp500();
  const by = new Map<string, UniverseName>();
  for (const row of base) by.set(row.symbol, row);
  for (const row of EXTRAS) {
    if (!by.has(row.symbol)) by.set(row.symbol, row);
  }
  return [...by.values()];
}
