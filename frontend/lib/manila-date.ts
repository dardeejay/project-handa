// Today's date (YYYY-MM-DD) in Olongapo, wherever the code runs.
export function manilaToday() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" })
}
