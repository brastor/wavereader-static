"use client";

import type { UserPreference } from "@/lib/api";

// 정적 사이트에는 계정이 없다. loggedIn=false 이면 화면이 개인 기능을 숨긴다.
const EMPTY = new Set<string>();
const noop = async (..._args: unknown[]) => {};

export function usePersonalization() {
  return {
    loggedIn: false as boolean,
    watchlistSet: EMPTY,
    portfolioSet: EMPTY,
    preferences: null as UserPreference | null,
    toggleWatchlist: noop,
    addToPortfolio: noop,
    updatePreferences: noop,
    refresh: noop,
  };
}
