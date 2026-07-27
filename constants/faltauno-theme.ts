export const colors = {
  primary: "#2e7d32",
  primaryDark: "#1b5e20",
  primarySoft: "#E8F5E9",
  danger: "#D64545",
  dangerSoft: "#FBE9E9",
  background: "#F7F8FA",
  card: "#FFFFFF",
  border: "#E9EBEF",
  text: "#1C1E21",
  textMuted: "#6B7280",
  white: "#FFFFFF",
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const shadow = {
  card: {
    shadowColor: "#0F172A",
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  soft: {
    shadowColor: "#0F172A",
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
};

export const typography = {
  h1: { fontSize: 26, fontWeight: "700" as const, color: colors.text },
  h2: { fontSize: 20, fontWeight: "700" as const, color: colors.text },
  h3: { fontSize: 16, fontWeight: "600" as const, color: colors.text },
  body: { fontSize: 14, fontWeight: "400" as const, color: colors.text },
  caption: { fontSize: 12, fontWeight: "500" as const, color: colors.textMuted },
};
