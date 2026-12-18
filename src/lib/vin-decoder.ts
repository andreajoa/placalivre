import { isValidVin, normalizeVin } from "./plate";

export interface DecodedVin {
  vin: string;
  valid: boolean;
  wmi: string;
  vds: string;
  vis: string;
  country: string;
  manufacturer: string;
  modelYear: number | null;
  plantCode: string;
  serialNumber: string;
  notes: string[];
  nhtsaMake?: string;
  nhtsaModel?: string;
  nhtsaBodyClass?: string;
}

const WMI_MAP: Record<string, { manufacturer: string; country: string }> = {
  "9BW": { manufacturer: "Volkswagen do Brasil", country: "Brasil" },
  "9BG": { manufacturer: "Chevrolet / General Motors do Brasil", country: "Brasil" },
  "9BD": { manufacturer: "Fiat Automóveis (Stellantis Brasil)", country: "Brasil" },
  "988": { manufacturer: "Jeep / Fiat Goiana (Stellantis Brasil)", country: "Brasil" },
  "9BH": { manufacturer: "Hyundai Motor Brasil", country: "Brasil" },
  "9BR": { manufacturer: "Toyota do Brasil", country: "Brasil" },
  "93H": { manufacturer: "Honda Automóveis do Brasil", country: "Brasil" },
  "93Y": { manufacturer: "Renault do Brasil", country: "Brasil" },
  "94D": { manufacturer: "Nissan do Brasil", country: "Brasil" },
  "9BF": { manufacturer: "Ford Motor Company Brasil", country: "Brasil" },
  "936": { manufacturer: "Peugeot (Stellantis Brasil)", country: "Brasil" },
  "935": { manufacturer: "Citroën (Stellantis Brasil)", country: "Brasil" },
  "93X": { manufacturer: "Mitsubishi / HPE Automotores Brasil", country: "Brasil" },
  "95P": { manufacturer: "CAOA Chery / Hyundai CAOA Brasil", country: "Brasil" },
  "98M": { manufacturer: "BMW do Brasil (Araquari/SC)", country: "Brasil" },
  "9BM": { manufacturer: "Mercedes-Benz do Brasil", country: "Brasil" },
  "99A": { manufacturer: "Audi do Brasil", country: "Brasil" },
  "9C2": { manufacturer: "Moto Honda da Amazônia", country: "Brasil" },
  "9C6": { manufacturer: "Yamaha Motor da Amazônia", country: "Brasil" },
  "9CD": { manufacturer: "Suzuki / JTZ Motos Brasil", country: "Brasil" },
  "99H": { manufacturer: "Shineray / Dafra Brasil", country: "Brasil" },
  "8AW": { manufacturer: "Volkswagen Argentina", country: "Argentina" },
  "8AG": { manufacturer: "Chevrolet / GM Argentina", country: "Argentina" },
  "8AP": { manufacturer: "Fiat Argentina", country: "Argentina" },
  "8AJ": { manufacturer: "Toyota Argentina (Hilux / SW4)", country: "Argentina" },
  "8AF": { manufacturer: "Ford Argentina (Ranger)", country: "Argentina" },
  "8AD": { manufacturer: "Peugeot Argentina (208 / 2008)", country: "Argentina" },
  "8A1": { manufacturer: "Renault Argentina", country: "Argentina" },
  "8AN": { manufacturer: "Nissan Argentina (Frontier)", country: "Argentina" },
  "3VW": { manufacturer: "Volkswagen México", country: "México" },
  "3N1": { manufacturer: "Nissan México (Versa / Sentra)", country: "México" },
  "3G1": { manufacturer: "General Motors México", country: "México" },
  "3FA": { manufacturer: "Ford México", country: "México" },
  "LGX": { manufacturer: "BYD Auto (China)", country: "China" },
  "LC0": { manufacturer: "BYD Auto (China)", country: "China" },
  "LGW": { manufacturer: "GWM / Haval (China)", country: "China" },
  "LVV": { manufacturer: "Chery Automobile (China)", country: "China" },
  "WBA": { manufacturer: "BMW AG (Alemanha)", country: "Alemanha" },
  "WDD": { manufacturer: "Mercedes-Benz (Alemanha)", country: "Alemanha" },
  "WAU": { manufacturer: "Audi AG (Alemanha)", country: "Alemanha" },
  "WVW": { manufacturer: "Volkswagen AG (Alemanha)", country: "Alemanha" },
  "KMH": { manufacturer: "Hyundai Motor (Coreia do Sul)", country: "Coreia do Sul" },
  "KNA": { manufacturer: "Kia Motors (Coreia do Sul)", country: "Coreia do Sul" },
  "JHM": { manufacturer: "Honda Motor (Japão)", country: "Japão" },
  "JTJ": { manufacturer: "Toyota / Lexus (Japão)", country: "Japão" },
  "JTD": { manufacturer: "Toyota Motor (Japão)", country: "Japão" },
};

const YEAR_CODE_MAP: Record<string, number> = {
  A: 2010,
  B: 2011,
  C: 2012,
  D: 2013,
  E: 2014,
  F: 2015,
  G: 2016,
  H: 2017,
  J: 2018,
  K: 2019,
  L: 2020,
  M: 2021,
  N: 2022,
  P: 2023,
  R: 2024,
  S: 2025,
  T: 2026,
  V: 2027,
  "1": 2001,
  "2": 2002,
  "3": 2003,
  "4": 2004,
  "5": 2005,
  "6": 2006,
  "7": 2007,
  "8": 2008,
  "9": 2009,
};

function inferCountryFromFirstChar(code: string): string {
  const first = code[0];
  if (first === "9") return "Brasil / América do Sul";
  if (first === "8") return "Argentina / América do Sul";
  if (first === "1" || first === "4" || first === "5") return "Estados Unidos";
  if (first === "2") return "Canadá";
  if (first === "3") return "México";
  if (first === "J") return "Japão";
  if (first === "K") return "Coreia do Sul";
  if (first === "L") return "China";
  if (first === "W") return "Alemanha";
  if (first === "V") return "França / Espanha";
  if (first === "Z") return "Itália";
  if (first === "S") return "Reino Unido";
  return "Origem internacional";
}

export function decodeVinLocal(rawVin: string): DecodedVin {
  const vin = normalizeVin(rawVin);
  const valid = isValidVin(vin);

  if (!valid) {
    return {
      vin,
      valid: false,
      wmi: vin.slice(0, 3),
      vds: vin.slice(3, 9),
      vis: vin.slice(9, 17),
      country: "Inválido",
      manufacturer: "Chassi incompleto ou inválido (precisa ter 17 caracteres sem I, O ou Q)",
      modelYear: null,
      plantCode: "",
      serialNumber: "",
      notes: [
        "O chassi (VIN) padrão ISO 3779 tem exatamente 17 caracteres alfanuméricos.",
        "As letras I, O e Q nunca existem em chassis reais para evitar confusão com 1 e 0.",
      ],
    };
  }

  const wmi = vin.slice(0, 3);
  const vds = vin.slice(3, 9);
  const vis = vin.slice(9, 17);
  const yearChar = vin[9];
  const plantCode = vin[10];
  const serialNumber = vin.slice(11);
  const wmiHit = WMI_MAP[wmi];

  const country = wmiHit?.country || inferCountryFromFirstChar(wmi);
  const manufacturer = wmiHit?.manufacturer || `Fabricante WMI ${wmi}`;
  const modelYear = YEAR_CODE_MAP[yearChar] ?? null;

  const notes = [
    `Os 3 primeiros dígitos (${wmi}) identificam o fabricante (${manufacturer}) e país de origem (${country}).`,
    modelYear
      ? `O 10º caractere (${yearChar}) corresponde ao ano-modelo ${modelYear} (ou ciclo anterior de 30 anos em carros clássicos).`
      : `O 10º caractere (${yearChar}) representa o ano-modelo codificado de fábrica.`,
    `Os 6 dígitos finais (${serialNumber}) são o número de série único que deve bater nos vidros, etiquetas e CRLV.`,
  ];

  return {
    vin,
    valid: true,
    wmi,
    vds,
    vis,
    country,
    manufacturer,
    modelYear,
    plantCode,
    serialNumber,
    notes,
  };
}

export async function decodeVinEnriched(rawVin: string): Promise<DecodedVin> {
  const local = decodeVinLocal(rawVin);
  if (!local.valid) return local;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(
      `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${local.vin}?format=json`,
      { signal: controller.signal, next: { revalidate: 86400 } }
    );
    clearTimeout(timeout);
    if (res.ok) {
      const json = (await res.json()) as {
        Results?: Array<{ Make?: string; Model?: string; BodyClass?: string }>;
      };
      const first = json.Results?.[0];
      if (first?.Make) {
        return {
          ...local,
          nhtsaMake: first.Make || undefined,
          nhtsaModel: first.Model || undefined,
          nhtsaBodyClass: first.BodyClass || undefined,
        };
      }
    }
  } catch {
    // Fallback silently to local ISO 3779 decoding
  }

  return local;
}
