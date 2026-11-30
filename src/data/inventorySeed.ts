import type { InventoryCategory, InventoryItem } from "../types";
import { toPhIso } from "../utils/formatters";

type SeedInventoryTuple = [
  code: string,
  name: string,
  category: InventoryCategory,
  unit: string,
  quantity: number,
  minimumStock: number,
  updatedMinutesAgo: number,
];

// 40 fictional community health supplies (20 medicines, 10 vaccines, 10 medical supplies).
// Initial distribution: 29 sufficient, 8 low stock, 3 out of stock.
// Fictional demonstration data only — not a formulary or universal storage guide.
const INVENTORY_SEED_ROWS: SeedInventoryTuple[] = [
  ["MED-001", "Paracetamol 500 mg Tablets", "Medicine", "Tablet", 480, 100, 105],
  ["MED-002", "Paracetamol Suspension", "Medicine", "Bottle", 42, 20, 100],
  ["MED-003", "Amlodipine 5 mg Tablets", "Medicine", "Tablet", 240, 100, 98],
  ["MED-004", "Losartan 50 mg Tablets", "Medicine", "Tablet", 190, 80, 95],
  ["MED-005", "Metformin 500 mg Tablets", "Medicine", "Tablet", 350, 100, 92],
  ["MED-006", "Oral Rehydration Salts", "Medicine", "Sachet", 18, 30, 90],
  ["MED-007", "Ascorbic Acid 500 mg Tablets", "Medicine", "Tablet", 310, 100, 89],
  ["MED-008", "Ferrous Sulfate Tablets", "Medicine", "Tablet", 45, 50, 86],
  ["MED-009", "Folic Acid Tablets", "Medicine", "Tablet", 160, 50, 85],
  ["MED-010", "Zinc Tablets", "Medicine", "Tablet", 0, 30, 82],
  ["MED-011", "Cetirizine 10 mg Tablets", "Medicine", "Tablet", 145, 60, 80],
  ["MED-012", "Loratadine Tablets", "Medicine", "Tablet", 24, 40, 78],
  ["MED-013", "Salbutamol Inhalers", "Medicine", "Inhaler", 0, 10, 75],
  ["MED-014", "Omeprazole 20 mg Capsules", "Medicine", "Capsule", 120, 50, 72],
  ["MED-015", "Calcium Carbonate Tablets", "Medicine", "Tablet", 220, 80, 70],
  ["MED-016", "Multivitamin Tablets", "Medicine", "Tablet", 280, 100, 68],
  ["MED-017", "Vitamin A Capsules", "Medicine", "Capsule", 35, 40, 65],
  ["MED-018", "Albendazole Tablets", "Medicine", "Tablet", 110, 40, 63],
  ["MED-019", "Mebendazole Tablets", "Medicine", "Tablet", 95, 40, 60],
  ["MED-020", "Amoxicillin Capsules", "Medicine", "Capsule", 180, 80, 56],

  ["VAC-001", "BCG Vaccine", "Vaccine", "Vial", 24, 10, 54],
  ["VAC-002", "Hepatitis B Vaccine", "Vaccine", "Vial", 48, 15, 52],
  ["VAC-003", "Pentavalent Vaccine", "Vaccine", "Vial", 8, 10, 50],
  ["VAC-004", "Oral Polio Vaccine", "Vaccine", "Vial", 32, 12, 48],
  ["VAC-005", "Inactivated Polio Vaccine", "Vaccine", "Vial", 18, 10, 46],
  ["VAC-006", "Measles-Rubella Vaccine", "Vaccine", "Vial", 6, 10, 44],
  ["VAC-007", "MMR Vaccine", "Vaccine", "Vial", 20, 10, 42],
  ["VAC-008", "Tetanus-Diphtheria Vaccine", "Vaccine", "Vial", 26, 10, 40],
  ["VAC-009", "Pneumococcal Conjugate Vaccine", "Vaccine", "Vial", 15, 10, 38],
  ["VAC-010", "Influenza Vaccine", "Vaccine", "Vial", 0, 10, 36],

  ["SUP-001", "Sterile Gauze", "Medical Supply", "Pack", 120, 30, 34],
  ["SUP-002", "Examination Gloves", "Medical Supply", "Box", 8, 5, 32],
  ["SUP-003", "Alcohol Swabs", "Medical Supply", "Piece", 250, 100, 30],
  ["SUP-004", "Adhesive Bandages", "Medical Supply", "Box", 14, 10, 28],
  ["SUP-005", "Disposable Face Masks", "Medical Supply", "Box", 4, 6, 26],
  ["SUP-006", "Cotton Balls", "Medical Supply", "Pack", 28, 15, 24],
  ["SUP-007", "Disposable Syringes", "Medical Supply", "Piece", 180, 100, 22],
  ["SUP-008", "Medical Adhesive Tape", "Medical Supply", "Roll", 16, 10, 20],
  ["SUP-009", "Sterile Dressing Pads", "Medical Supply", "Pack", 9, 12, 18],
  ["SUP-010", "Antiseptic Solution", "Medical Supply", "Bottle", 18, 8, 16],
];

export function createSeedInventory(anchorEndMs: number): InventoryItem[] {
  return INVENTORY_SEED_ROWS.map(
    ([code, name, category, unit, quantity, minimumStock, updatedMinutesAgo], index) => ({
      id: `supply-${index + 1}`,
      code,
      name,
      category,
      unit,
      quantity,
      minimumStock,
      updatedAt: toPhIso(anchorEndMs - updatedMinutesAgo * 60_000),
    }),
  );
}
