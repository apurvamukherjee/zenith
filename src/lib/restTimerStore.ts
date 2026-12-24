import { useSyncExternalStore } from "react";
import { hapticMedium } from "./haptics";
import { playBellDing, playRockyFanfare, playTick } from "./audio";
import { db } from "../db/db";
import { notify, isNativeNotifications, scheduleRestNotification, cancelRestNotification } from "./notifications";

// Global rest-timer state. One timer for the whole app: the dock on Train, the
// Focus view and the floating chip everywhere else all subscribe to it, and
// starting a new rest replaces any running one.
//
// It survives a reload (a phone that locked mid-rest often comes back to a
// fresh page), so the end time is mirrored to localStorage. Not Dexie: it has
// to be readable before the first render.

interface RestTimerState {
  active: boolean;
  totalSec: number;
  remaining: number;   // seconds, rounded down for display
  paused: boolean;
  label?: string;      // e.g. "Bench Press" — shown on the floating chip
}

type Listener = (s: RestTimerState) => void;

let state: RestTimerState = {
  active: false, totalSec: 0, remaining: 0, paused: false,
};
const listeners = new Set<Listener>();
let endsAt = 0;             // epoch ms when the timer will hit zero (drift-safe)
let pausedRemaining = 0;    // seconds banked while paused
let tickHandle: number | null = null;
let firedZero = false;
let sound = true;

const SAVED_KEY = "zenith:rest";
interface Saved { endsAt: number; totalSec: number; label?: string }
// Private windows can refuse storage; the timer still runs, it just won't survive a reload.
function save() {
  try {
    if (state.active && !state.paused) {
      const row: Saved = { endsAt, totalSec: state.totalSec, label: state.label };
      localStorage.setItem(SAVED_KEY, JSON.stringify(row));
    } else localStorage.removeItem(SAVED_KEY);
  } catch { /* see above */ }
}

function restBody(): string { return state.label ? `Back to ${state.label}` : "Next set — go."; }

// Native: the OS owns the "Rest over" alert so it lands with the app backgrounded.
function armNative() {
  if (isNativeNotifications()) void scheduleRestNotification("Rest over", restBody(), new Date(endsAt));
}
function disarmNative() {
  if (isNativeNotifications()) void cancelRestNotification();
}

function publish() {
  listeners.forEach((l) => l(state));
}

const computeRemainingFrom = (at: number) => Math.max(0, Math.ceil((at - Date.now()) / 1000));

function computeRemaining(): number {
  if (!state.active) return 0;
  if (state.paused) return pausedRemaining;
  return computeRemainingFrom(endsAt);
}

function tick() {
  const rem = computeRemaining();
  if (state.remaining !== rem) {
    state = { ...state, remaining: rem };
    publish();
    if (sound && !state.paused && rem > 0 && rem <= 3) playTick();
  }
  if (rem <= 0 && state.active && !state.paused) {
    if (!firedZero) {
      firedZero = true;
      hapticMedium();
      if (!isNativeNotifications()) void notify("Rest over", restBody());
      // Egg #9: Rocky trumpets on completion of a rest that started at
      // *exactly* 3:20 (200 s). Not 3:19, not 3:21.
      if (state.totalSec === 200) playRockyFanfare();
      else if (sound) playBellDing();
      stop();
    }
  }
}

function ensureTicking() {
  if (tickHandle != null) return;
  // 250 ms cadence — smooth-looking, cheap. Not a battery drain.
  tickHandle = window.setInterval(tick, 250);
}
function stopTicking() {
  if (tickHandle != null) { window.clearInterval(tickHandle); tickHandle = null; }
}

// ---- Public API ------------------------------------------------------------

export function startRest(seconds: number, label?: string): void {
  if (seconds <= 0) return;
  void db.settings.get("restSound").then((row) => { sound = Number(row?.value ?? 1) === 1; });
  firedZero = false;
  endsAt = Date.now() + seconds * 1000;
  pausedRemaining = seconds;
  state = { active: true, totalSec: seconds, remaining: seconds, paused: false, label };
  save();
  armNative();
  ensureTicking();
  publish();
}

export function pauseRest(): void {
  if (!state.active || state.paused) return;
  pausedRemaining = computeRemaining();
  state = { ...state, paused: true, remaining: pausedRemaining };
  save();
  disarmNative();
  publish();
}

export function resumeRest(): void {
  if (!state.active || !state.paused) return;
  endsAt = Date.now() + pausedRemaining * 1000;
  state = { ...state, paused: false };
  save();
  armNative();
  publish();
}

function stop(): void {
  state = { ...state, active: false, remaining: 0, paused: false };
  save();
  stopTicking();
  publish();
}
// User-initiated skip also withdraws the pending OS alert; the natural
// zero-hit stop() above must not, or it would cancel the alert as it lands.
export function skipRest(): void {
  disarmNative();
  stop();
}

function getRestState(): RestTimerState { return state; }

function subscribeRest(l: Listener): () => void {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

export function useRestTimer(): RestTimerState {
  return useSyncExternalStore(subscribeRest, getRestState, getRestState);
}

// ±N seconds on a running rest. Clamped at 0 (which ends it like a skip).
export function addRest(deltaSec: number): void {
  if (!state.active) return;
  const rem = Math.max(0, computeRemaining() + deltaSec);
  if (rem === 0) { skipRest(); return; }
  if (state.paused) pausedRemaining = rem;
  else endsAt = Date.now() + rem * 1000;
  state = { ...state, remaining: rem, totalSec: Math.max(state.totalSec + deltaSec, rem) };
  save();
  disarmNative();
  if (!state.paused) armNative();
  publish();
}

// Pick a rest back up after a reload.
function resumeSaved() {
  try {
    const row = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "null") as Saved | null;
    if (!row || !(row.endsAt > Date.now())) return;
    endsAt = row.endsAt;
    state = { active: true, totalSec: row.totalSec, remaining: computeRemainingFrom(row.endsAt), paused: false, label: row.label };
    ensureTicking();
  } catch { /* nothing saved, or storage is off */ }
}
resumeSaved();
