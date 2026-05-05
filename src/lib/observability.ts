type LogLevel = "info" | "warn" | "error";

type LogPayload = {
  event: string;
  [key: string]: unknown;
};

const write = (level: LogLevel, payload: LogPayload) => {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    ...payload
  });
  if (level === "error") {
    console.error(line);
    return;
  }
  if (level === "warn") {
    console.warn(line);
    return;
  }
  console.info(line);
};

export const logInfo = (payload: LogPayload) => write("info", payload);
export const logWarn = (payload: LogPayload) => write("warn", payload);
export const logError = (payload: LogPayload) => write("error", payload);
