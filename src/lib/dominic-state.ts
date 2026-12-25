/**
 * Retired compatibility shim.
 *
 * Dominic no longer has an app-tracked physical location, room, activity,
 * movement, arrival/departure, or presence state. The active app does not
 * import this module. These exports only keep two obsolete root-level source
 * snapshots from breaking if opened independently; they never access Supabase.
 */
export type DominicState = never;

export async function getCurrentDominicState(_userId: string): Promise<null> {
  return null;
}
