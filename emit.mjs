/**
 * Build a Hachure TrustBundle from a command run's outcome.
 *
 * Dependency-free by design: a TrustBundle is plain JSON, and this producer
 * needs nothing beyond what the format itself defines. The action.yml
 * smoke-check step derives the emitted bundle with `npx hachure derive`.
 *
 * Honesty model: the claim's value IS the outcome (true/false), the run
 * output entails it, and the verification event records that the run was
 * observed. A verified claim that the suite fails is more useful than a
 * missing bundle.
 */

import { readFileSync, writeFileSync } from 'node:fs';

const SCHEMA_VERSION = 6;

const env = (name, fallback = '') => process.env[name] || fallback;

const exitCode = Number(env('HACHURE_EXIT_CODE', '1'));
const passed = exitCode === 0;
const command = env('HACHURE_RUN', 'unknown-command');
const field = env('HACHURE_FIELD', 'test-suite-passes');

const repo = env('GITHUB_REPOSITORY', 'unknown/unknown');
const sha = env('GITHUB_SHA', 'unknown');
const producerId = env('HACHURE_PRODUCER_ID') || repo.split('/').pop();
const subjectType = env('HACHURE_SUBJECT_TYPE', 'git-repository');
const subjectId = env('HACHURE_SUBJECT_ID') || `${repo}@${sha}`;
const outputPath = env('HACHURE_OUTPUT', 'trust-bundle.json');

let log = '';
try {
  log = readFileSync(env('HACHURE_LOG'), 'utf8');
} catch {
  log = '(no output captured)';
}
const excerpt = log.length > 2000 ? `…${log.slice(-2000)}` : log;

const now = new Date().toISOString();
const slug = field.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const id = (kind) => `${producerId}.ci.${slug}.${kind}`;
const integrityRef = `git:${sha}`;

const runUrl = env('GITHUB_SERVER_URL') && env('GITHUB_RUN_ID')
  ? `${env('GITHUB_SERVER_URL')}/${repo}/actions/runs/${env('GITHUB_RUN_ID')}`
  : 'local-run';

const bundle = {
  schemaVersion: SCHEMA_VERSION,
  source: `${producerId}:run-${env('GITHUB_RUN_ID', 'local')}`,
  producerId,
  claims: [
    {
      id: id('claim'),
      subjectType,
      subjectId,
      facet: `${producerId}.ci`,
      claimType: 'software-evidence',
      fieldOrBehavior: field,
      value: passed,
      createdAt: now,
      updatedAt: now,
      impactLevel: 'high',
      verificationPolicyId: id('policy'),
      currentIntegrityRef: integrityRef,
    },
  ],
  evidence: [
    {
      id: id('evidence'),
      claimId: id('claim'),
      evidenceType: 'test_output',
      method: 'validation',
      sourceRef: runUrl,
      excerptOrSummary: `\`${command}\` exited ${exitCode}.\n${excerpt}`,
      observedAt: now,
      collectedBy: 'hachure-org/hachure-action',
      integrityRef,
      passing: true,
      blocking: true,
      supportStrength: 'entails',
    },
  ],
  policies: [
    {
      id: id('policy'),
      claimType: 'software-evidence',
      requiredEvidence: ['test_output'],
      requiredMethods: ['validation'],
      requiresCorroboration: false,
      acceptanceCriteria: ['command outcome captured for the attested commit'],
      reviewAuthority: 'repo policy',
      validityRule: { kind: 'commit' },
      stalenessTriggers: ['new commit'],
      conflictRules: [],
      impactLevel: 'high',
    },
  ],
  events: [
    {
      id: id('event'),
      claimId: id('claim'),
      status: 'verified',
      actor: `github-actions:${env('GITHUB_WORKFLOW', 'workflow')}`,
      method: 'automated-validation',
      evidenceIds: [id('evidence')],
      createdAt: now,
      verifiedAt: now,
    },
  ],
};

writeFileSync(outputPath, JSON.stringify(bundle, null, 2) + '\n');
console.log(`wrote ${outputPath}: ${field} = ${passed} for ${subjectId}`);
