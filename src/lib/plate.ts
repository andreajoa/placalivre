const OLD_PLATE_REGEX = /^[A-Z]{3}[0-9]{4}$/;
const MERCOSUL_PLATE_REGEX = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/;
const VIN_REGEX = /^[A-HJ-NPR-Z0-9]{17}$/;

const DIGIT_TO_MERCOSUL: Record<string, string> = {
  "0": "A",
  "1": "B",
  "2": "C",
  "3": "D",
  "4": "E",
  "5": "F",
  "6": "G",
  "7": "H",
  "8": "I",
  "9": "J",
};

const MERCOSUL_TO_DIGIT: Record<string, string> = Object.fromEntries(
  Object.entries(DIGIT_TO_MERCOSUL).map(([k, v]) => [v, k])
);

export function normalizePlate(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 7);
}

export function isValidPlate(input: string): boolean {
  const plate = normalizePlate(input);
  return OLD_PLATE_REGEX.test(plate) || MERCOSUL_PLATE_REGEX.test(plate);
}

export function isMercosulPlate(input: string): boolean {
  return MERCOSUL_PLATE_REGEX.test(normalizePlate(input));
}

export function toMercosulPlate(input: string): string {
  const plate = normalizePlate(input);
  if (MERCOSUL_PLATE_REGEX.test(plate)) return plate;
  if (!OLD_PLATE_REGEX.test(plate)) return plate;
  const fifth = DIGIT_TO_MERCOSUL[plate[4]] || plate[4];
  return `${plate.slice(0, 4)}${fifth}${plate.slice(5)}`;
}

export function toLegacyPlate(input: string): string {
  const plate = normalizePlate(input);
  if (OLD_PLATE_REGEX.test(plate)) return plate;
  if (!MERCOSUL_PLATE_REGEX.test(plate)) return plate;
  const fifth = MERCOSUL_TO_DIGIT[plate[4]] || plate[4];
  return `${plate.slice(0, 4)}${fifth}${plate.slice(5)}`;
}

export function formatPlateDisplay(input: string): string {
  const plate = normalizePlate(input);
  if (plate.length !== 7) return plate;
  if (OLD_PLATE_REGEX.test(plate)) {
    return `${plate.slice(0, 3)}-${plate.slice(3)}`;
  }
  return `${plate.slice(0, 3)}${plate.slice(3)}`;
}

export function normalizeVin(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 17);
}

export function isValidVin(input: string): boolean {
  return VIN_REGEX.test(normalizeVin(input));
}

export function detectInputType(raw: string): "PLATE" | "VIN" | "URL" | "MODEL" {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed) || /(olx\.com|webmotors\.com|mercadolivre\.com|icarros\.com|kavak\.com)/i.test(trimmed)) {
    return "URL";
  }
  const clean = trimmed.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (clean.length === 7 && isValidPlate(clean)) return "PLATE";
  if (clean.length === 17 && isValidVin(clean)) return "VIN";
  return "MODEL";
}
