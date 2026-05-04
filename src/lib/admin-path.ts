const DEFAULT_ADMIN_PATH = "/dashboard-ax7p9";

const normalizePath = (value: string) => {
  const withLeadingSlash = value.startsWith("/") ? value : `/${value}`;
  return withLeadingSlash.replace(/\/+$/, "");
};

export const ADMIN_PUBLIC_PATH = normalizePath(
  process.env.NEXT_PUBLIC_ADMIN_PATH || DEFAULT_ADMIN_PATH
);
