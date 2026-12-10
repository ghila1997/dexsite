"use client";

import { useEffect } from "react";

/** Questo telefono e' gia' entrato nell'app almeno una volta: l'accesso dice "Bentornato" invece di "Accedi". */
export const RETURNING_KEY = "dexsite:returning";

export function isReturning(): boolean {
  try {
    return localStorage.getItem(RETURNING_KEY) === "1";
  } catch {
    return false;
  }
}

/** Nel layout dell'app: segna il telefono come gia' entrato. */
export function ReturningMark() {
  useEffect(() => {
    try {
      localStorage.setItem(RETURNING_KEY, "1");
    } catch {
      // navigazione privata: resta "Accedi"
    }
  }, []);
  return null;
}
