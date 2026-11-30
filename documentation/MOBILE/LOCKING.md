# Mobile app lock

The database stays encrypted in both lock modes. SecureStore holds the database key. In secure mode the OS gates access to it with device authentication. With lock off, the lock route opens the database without prompting and Settings disables manual Lock.

AsyncStorage holds non-sensitive onboarding state, the desired authentication preference and the mode used when the key was last stored. The latter two can differ during a preference change. Read the existing key using its stored mode and preserve its value when re-saving under the new mode. Define AsyncStorage keys and finite value enums in [async-storage.ts](../../apps/mobile/src/lib/async-storage.ts).

The [lock provider](../../apps/mobile/src/lib/lock-context.tsx) clears the in-memory database reference and the connection factory holding the unlocked key on lock. Client saves that also write pregnancy history open a separate encrypted connection and close it after commit or rollback. Unlock retrieves the key and initializes the database before continuing. See [locking.ts](../../apps/mobile/src/lib/locking.ts) for key creation and preference changes.
