const friendly: Record<string, string> = {
  'auth/email-already-in-use': 'This email is already registered. Choose a different one.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/weak-password': 'Password should be at least 6 characters.',
  'auth/user-not-found': 'No account found with this email.',
  'auth/wrong-password': 'Incorrect password.',
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/operation-not-allowed': 'Email/password sign-in is not enabled in the Firebase console.',
  'auth/user-mismatch': 'This action requires your own credentials.',
  'auth/requires-recent-login': 'Please sign out and sign back in before changing your password.',
  'permission-denied': 'You do not have permission to do that.',
  'unavailable': 'Firebase is unavailable right now. Check your connection.',
};

export function toFriendlyError(err: unknown): Error {
  const code = (err as { code?: string } | null)?.code?.toLowerCase() ?? '';
  const message = friendly[code] ?? (err instanceof Error ? err.message : 'Something went wrong.');
  return new Error(message);
}