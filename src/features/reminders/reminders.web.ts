/** A web page cannot wake up at a set time without a push service, so the site has no reminders. */
export const canRemind = false;
export const allowReminders = async (): Promise<boolean> => false;
export function useReminders(): void {}
