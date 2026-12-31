/** Keys of the JSON documents kept on the device; storage.ts and storage.web.ts share them. */
export const Keys = {
  sessions: 'sessions.v1',
  activeTraining: 'activeTraining.v1',
  /** Programs from the server, by id. */
  programs: 'programs.v1',
  lastSyncAt: 'lastSyncAt.v1',
  /** The miss limit last picked per exercise id. */
  missLimits: 'missLimits.v1',
  /** The last checkout total picked per exercise id. */
  checkoutFinish: 'checkoutFinish.v1',
  /** The doubles last picked per exercise id. */
  doubleTargets: 'doubleTargets.v1',
  /** Challenge entries played but not yet accepted by the server. */
  challengeOutbox: 'challengeOutbox.v1',
} as const;
