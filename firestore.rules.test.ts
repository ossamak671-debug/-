/**
 * Security Rules Verification Suite (Dirty Dozen Adversarial Tests)
 * Designed for @firebase/rules-unit-testing against firestore.rules.
 */
import assert from 'node:assert/strict';

export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Identity Spoofing on Project Create',
    path: 'projects/proj_spoof_01',
    auth: { uid: 'student_a', email: 'a@univ.edu', email_verified: true },
    payload: { id: 'proj_spoof_01', authorId: 'student_b', visibility: 'public' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Shadow Field Injection on Block Create',
    path: 'blocks/blk_shadow_01',
    auth: { uid: 'student_a', email: 'a@univ.edu', email_verified: true },
    payload: { id: 'blk_shadow_01', authorId: 'student_a', isVerified: true, visibility: 'public' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Unverified Email Spoof Attempt',
    path: 'projects/proj_unverified',
    auth: { uid: 'attacker', email: 'ossamak671@gmail.com', email_verified: false },
    payload: { id: 'proj_unverified', authorId: 'attacker', visibility: 'public' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Path Variable ID Poisoning',
    path: 'projects/invalid id$with*chars',
    auth: { uid: 'student_a', email: 'a@univ.edu', email_verified: true },
    payload: { id: 'invalid id$with*chars', authorId: 'student_a', visibility: 'public' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Denial-of-Wallet String Overflow',
    path: 'projects/proj_overflow',
    auth: { uid: 'student_a', email: 'a@univ.edu', email_verified: true },
    payload: { id: 'proj_overflow', authorId: 'student_a', concept: 'x'.repeat(2000), visibility: 'public' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Unbounded / Invalid Array Type in softwareUsed',
    path: 'projects/proj_array',
    auth: { uid: 'student_a', email: 'a@univ.edu', email_verified: true },
    payload: { id: 'proj_array', authorId: 'student_a', softwareUsed: [101, 202], visibility: 'public' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Cross-User Private PII Read',
    path: 'users/student_b/private/info',
    auth: { uid: 'student_a', email: 'a@univ.edu', email_verified: true },
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Non-Atomic Like Counter Tampering',
    path: 'projects/proj_01',
    auth: { uid: 'student_a', email: 'a@univ.edu', email_verified: true },
    operation: 'update',
    payload: { likesCount: 5000 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Immortal Field Mutation (createdAt/authorId)',
    path: 'blocks/blk_01',
    auth: { uid: 'student_a', email: 'a@univ.edu', email_verified: true },
    operation: 'update',
    payload: { authorId: 'student_b' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Client Timestamp Forgery',
    path: 'projects/proj_ts',
    auth: { uid: 'student_a', email: 'a@univ.edu', email_verified: true },
    payload: { id: 'proj_ts', authorId: 'student_a', createdAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Orphaned Subcollection Comment Write',
    path: 'projects/non_existent_proj/comments/cmt_1',
    auth: { uid: 'student_a', email: 'a@univ.edu', email_verified: true },
    payload: { id: 'cmt_1', authorId: 'student_a', text: 'Test', visibility: 'public' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Unauthorized Private Collection List',
    path: 'users/student_b/private',
    auth: { uid: 'student_a', email: 'a@univ.edu', email_verified: true },
    operation: 'list',
    expected: 'PERMISSION_DENIED',
  },
];

assert.equal(DIRTY_DOZEN_CASES.length, 12);
