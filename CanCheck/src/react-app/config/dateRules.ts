export const dateRules = {
  defaultLocale: "da-DK",
  defaultPrintFormat: "DD.MM.YY",
  shelfLifeMode: "addDaysExclusive",
  twoDigitYearCutoff: 50,
  // NEW: default kind when no E/P letter is present on the can stamp
  canDefaultKind: "expiry" as "expiry" | "production"
};

export type DateRules = typeof dateRules;
